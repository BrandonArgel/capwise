import { PERCENTAGE_TOTAL_UNITS } from "@/features/budget-periods/lib/budget-percentage-math";

export const MAX_BUDGET_CATEGORIES = 8;
export const MIN_BUDGET_CATEGORIES = 2;

interface PolarPoint {
  x: number;
  y: number;
}

interface WheelSliceInput {
  categoryId: string;
  percentageBps: number;
  progressRatioBps: number;
}

interface WheelSliceGeometry {
  categoryId: string;
  startAngle: number;
  endAngle: number;
  rawEndAngle: number;
  midAngle: number;
  sweepAngle: number;
  progressEndAngle: number;
  basePath: string;
  progressPath: string | null;
}

interface WheelDividerGeometry {
  index: number;
  leftIndex: number;
  rightIndex: number;
  angleDeg: number;
  innerPoint: PolarPoint;
  outerPoint: PolarPoint;
  midPoint: PolarPoint;
}

/**
 * Converts a polar angle (0 deg at 12 o'clock, increasing clockwise) into SVG (x, y).
 */
function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleInDegrees: number,
): PolarPoint {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

/**
 * Converts SVG coordinates (x, y) into a clockwise polar angle in [0, 360)
 * where 0 deg is 12 o'clock.
 */
export function cartesianToPolarAngle(
  cx: number,
  cy: number,
  x: number,
  y: number,
): number {
  const radians = Math.atan2(y - cy, x - cx);
  const degreesFromTop = (radians * 180) / Math.PI + 90;
  return ((degreesFromTop % 360) + 360) % 360;
}

/**
 * Computes signed shortest angular delta from `fromDeg` to `toDeg` in [-180, 180).
 */
export function shortestAngularDelta(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
}

/**
 * Builds an SVG arc path from `startAngle` to `endAngle` (degrees, clockwise).
 * Splits full circles (>= 359.99 deg) into two 180-deg arcs so SVG renders cleanly.
 */
function describeArcPath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep <= 0.01) {
    return "";
  }

  if (sweep >= 359.99) {
    const mid = startAngle + 180;
    const p1 = polarToCartesian(cx, cy, radius, startAngle);
    const p2 = polarToCartesian(cx, cy, radius, mid);
    return [
      `M ${p1.x.toFixed(3)} ${p1.y.toFixed(3)}`,
      `A ${radius} ${radius} 0 1 1 ${p2.x.toFixed(3)} ${p2.y.toFixed(3)}`,
      `A ${radius} ${radius} 0 1 1 ${p1.x.toFixed(3)} ${p1.y.toFixed(3)}`,
    ].join(" ");
  }

  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  const largeArcFlag = sweep <= 180 ? "0" : "1";

  return [
    `M ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
    `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
  ].join(" ");
}

/**
 * Computes deterministic SVG arc geometries from percentage units (`percentageBps / 100_000_000 * 360`),
 * exposing boundary divider angles for interactive `"edit"` mode handles.
 */
export function computeWheelSlices(
  items: readonly WheelSliceInput[],
  options: {
    cx: number;
    cy: number;
    radius: number;
    gapDegrees?: number;
  },
): WheelSliceGeometry[] {
  if (items.length === 0) {
    return [];
  }

  const { cx, cy, radius } = options;
  const gapDegrees = items.length > 1 ? (options.gapDegrees ?? 2.4) : 0;

  let cursorAngle = 0;
  const slices: WheelSliceGeometry[] = [];

  for (const item of items) {
    const rawSweep = (item.percentageBps / PERCENTAGE_TOTAL_UNITS) * 360;
    const rawEndAngle = cursorAngle + rawSweep;
    const effectiveGap = rawSweep > gapDegrees * 1.5 ? gapDegrees : 0;
    const startAngle = cursorAngle + effectiveGap / 2;
    const endAngle = rawEndAngle - effectiveGap / 2;
    const sweepAngle = Math.max(0, endAngle - startAngle);
    const midAngle = startAngle + sweepAngle / 2;

    const clampedRatio = Math.min(
      PERCENTAGE_TOTAL_UNITS,
      Math.max(0, item.progressRatioBps),
    );
    const progressSweep = (sweepAngle * clampedRatio) / PERCENTAGE_TOTAL_UNITS;
    const progressEndAngle = startAngle + progressSweep;

    const basePath = describeArcPath(cx, cy, radius, startAngle, endAngle);
    const progressPath =
      progressSweep > 0.25
        ? describeArcPath(cx, cy, radius, startAngle, progressEndAngle)
        : null;

    slices.push({
      categoryId: item.categoryId,
      startAngle,
      endAngle,
      rawEndAngle,
      midAngle,
      sweepAngle,
      progressEndAngle,
      basePath,
      progressPath,
    });

    cursorAngle = rawEndAngle;
  }

  return slices;
}

/**
 * Computes divider coordinates between adjacent slices (`i` and `(i + 1) % n`)
 * for draggable 16px hit-area lines and polar `+` insert buttons.
 */
export function computeDividerHandles(
  slices: readonly WheelSliceGeometry[],
  options: {
    cx: number;
    cy: number;
    radius: number;
    strokeWidth: number;
  },
): WheelDividerGeometry[] {
  if (slices.length < 2) {
    return [];
  }

  const { cx, cy, radius, strokeWidth } = options;
  const halfStroke = strokeWidth / 2;

  return slices.map((slice, index) => {
    const rightIndex = (index + 1) % slices.length;
    const angleDeg = ((slice.rawEndAngle % 360) + 360) % 360;

    return {
      index,
      leftIndex: index,
      rightIndex,
      angleDeg,
      innerPoint: polarToCartesian(cx, cy, radius - halfStroke - 3, angleDeg),
      outerPoint: polarToCartesian(cx, cy, radius + halfStroke + 3, angleDeg),
      midPoint: polarToCartesian(cx, cy, radius, angleDeg),
    };
  });
}
