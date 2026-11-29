"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import {
  formatPercentageUnits,
  MIN_CATEGORY_PERCENTAGE,
  PERCENTAGE_ONE_PERCENT,
  PERCENTAGE_TOTAL_UNITS,
} from "@/features/budget-periods/lib/budget-percentage-math";
import {
  cartesianToPolarAngle,
  computeDividerHandles,
  computeWheelSlices,
  MAX_BUDGET_CATEGORIES,
  shortestAngularDelta,
} from "@/features/budget-periods/utils/wheel-geometry";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
} from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";

export interface BudgetWheelCategory {
  categoryId: string;
  name: string;
  percentageBps: number;
  allocatedMinorUnits: number;
  spentMinorUnits: number;
  pendingFixedMinorUnits: number;
  availableMinorUnits: number;
  progressRatioBps: number;
  color: string;
}

interface BudgetWheelProps {
  mode?: "view" | "edit";
  categories: BudgetWheelCategory[];
  totalAvailableMinorUnits: number;
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
  currencyCode: CurrencyCode;
  locale: Locale;
  editIncomeMinorUnits?: number;
  editTotalBps?: number;
  onAdjustBoundary?: (
    leftIndex: number,
    rightIndex: number,
    nextLeftBps: number,
    nextRightBps: number,
  ) => void;
  onInsertAtBoundary?: (boundaryIndex: number) => void;
}

interface ActiveDragState {
  dividerIndex: number;
  leftIndex: number;
  rightIndex: number;
  startPointerAngle: number;
  initialLeftBps: number;
  initialRightBps: number;
}

const VIEWBOX_SIZE = 280;
const CENTER = VIEWBOX_SIZE / 2;
const WHEEL_RADIUS = 104;
const DEFAULT_STROKE = 24;
const ACTIVE_STROKE = 28;

export function BudgetWheel({
  mode = "view",
  categories,
  totalAvailableMinorUnits,
  selectedCategoryId,
  onSelectCategory,
  currencyCode,
  locale,
  editIncomeMinorUnits,
  editTotalBps,
  onAdjustBoundary,
  onInsertAtBoundary,
}: BudgetWheelProps) {
  const t = useTranslations("features.budgetPeriods.wheel");
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [hoveredCategoryId, setHoveredCategoryId] = useState<string | null>(
    null,
  );
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);

  const isEditMode = mode === "edit";
  const isDragging = dragState !== null;

  const slices = computeWheelSlices(categories, {
    cx: CENTER,
    cy: CENTER,
    radius: WHEEL_RADIUS,
    gapDegrees: isEditMode ? 1.5 : 2.5,
  });

  const dividers = isEditMode
    ? computeDividerHandles(slices, {
        cx: CENTER,
        cy: CENTER,
        radius: WHEEL_RADIUS,
        strokeWidth: DEFAULT_STROKE,
      })
    : [];

  const categoryById = new Map(
    categories.map((category) => [category.categoryId, category]),
  );

  const focusedCategoryId = hoveredCategoryId ?? selectedCategoryId;
  const focusedCategory = focusedCategoryId
    ? (categoryById.get(focusedCategoryId) ?? null)
    : null;

  const centerTitle = focusedCategory
    ? focusedCategory.name
    : isEditMode
      ? t("editTotalLabel", {
          percent: formatPercentageUnits(
            editTotalBps ?? PERCENTAGE_TOTAL_UNITS,
          ),
        })
      : t("totalAvailableLabel");

  const centerSubtitle = focusedCategory
    ? t("categoryAllocation", {
        percent: formatPercentageUnits(focusedCategory.percentageBps),
      })
    : isEditMode
      ? t("editCenterHint")
      : t("monthRemainingHint");

  const centerAmountMinor = focusedCategory
    ? isEditMode
      ? focusedCategory.allocatedMinorUnits
      : focusedCategory.availableMinorUnits
    : isEditMode
      ? (editIncomeMinorUnits ?? totalAvailableMinorUnits)
      : totalAvailableMinorUnits;

  const isNegativeCenter = !isEditMode && centerAmountMinor < 0;

  function getPointerAngleFromEvent(clientX: number, clientY: number): number {
    const svg = svgRef.current;
    if (!svg) {
      return 0;
    }
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return 0;
    }
    const svgX = ((clientX - rect.left) / rect.width) * VIEWBOX_SIZE;
    const svgY = ((clientY - rect.top) / rect.height) * VIEWBOX_SIZE;
    return cartesianToPolarAngle(CENTER, CENTER, svgX, svgY);
  }

  return (
    <div
      data-mode={mode}
      className="relative mx-auto flex aspect-square w-full max-w-[280px] items-center justify-center select-none"
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
        className="size-full touch-none overflow-visible"
        role="img"
        aria-label={t("ariaLabel")}
      >
        <title>{t("ariaLabel")}</title>

        <circle
          cx={CENTER}
          cy={CENTER}
          r={WHEEL_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={DEFAULT_STROKE}
          className="text-muted/40"
        />

        {slices.map((slice) => {
          const category = categoryById.get(slice.categoryId);
          if (!category || !slice.basePath) {
            return null;
          }

          const isSelected = selectedCategoryId === category.categoryId;
          const isHovered = hoveredCategoryId === category.categoryId;
          const isActive = isSelected || isHovered;
          const isOverBudget = !isEditMode && category.availableMinorUnits < 0;
          const progressStroke = isOverBudget
            ? "var(--destructive)"
            : category.color;
          const percentValue = formatPercentageUnits(category.percentageBps);
          const formattedAmount = formatMinorUnitsAsCurrency(
            isEditMode
              ? category.allocatedMinorUnits
              : category.availableMinorUnits,
            currencyCode,
            locale,
          );

          return (
            /* biome-ignore lint/a11y/useSemanticElements: <button> is invalid inside <svg>; slice group requires button semantics */
            <g
              key={category.categoryId}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={t("sliceAriaLabel", {
                name: category.name,
                percent: percentValue,
                available: formattedAmount,
              })}
              className="cursor-pointer outline-none focus-visible:opacity-100"
              onMouseEnter={() => setHoveredCategoryId(category.categoryId)}
              onMouseLeave={() => setHoveredCategoryId(null)}
              onFocus={() => setHoveredCategoryId(category.categoryId)}
              onBlur={() => setHoveredCategoryId(null)}
              onClick={() =>
                onSelectCategory(isSelected ? null : category.categoryId)
              }
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectCategory(isSelected ? null : category.categoryId);
                }
              }}
            >
              <path
                d={slice.basePath}
                fill="none"
                stroke={category.color}
                strokeWidth={isActive ? ACTIVE_STROKE : DEFAULT_STROKE}
                strokeOpacity={
                  isEditMode ? (isActive ? 1 : 0.85) : isActive ? 0.3 : 0.18
                }
                strokeLinecap="butt"
                className={
                  isDragging
                    ? undefined
                    : "transition-[opacity,fill,stroke] duration-150"
                }
              />

              {!isEditMode && slice.progressPath ? (
                <path
                  d={slice.progressPath}
                  fill="none"
                  stroke={progressStroke}
                  strokeWidth={isActive ? ACTIVE_STROKE : DEFAULT_STROKE}
                  strokeOpacity={isActive ? 1 : 0.88}
                  strokeLinecap="butt"
                  className={
                    isDragging
                      ? undefined
                      : "transition-[opacity,fill,stroke] duration-150"
                  }
                />
              ) : null}

              {isSelected ? (
                <path
                  d={slice.basePath}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeOpacity={0.45}
                  className="text-foreground"
                />
              ) : null}
            </g>
          );
        })}

        {isEditMode
          ? dividers.map((divider) => {
              const leftCategory = categories[divider.leftIndex];
              const rightCategory = categories[divider.rightIndex];
              if (!leftCategory || !rightCategory) {
                return null;
              }

              const isDraggingThis = dragState?.dividerIndex === divider.index;
              const canInsert =
                Boolean(onInsertAtBoundary) &&
                categories.length < MAX_BUDGET_CATEGORIES &&
                Math.max(
                  leftCategory.percentageBps,
                  rightCategory.percentageBps,
                ) >=
                  MIN_CATEGORY_PERCENTAGE * 2;

              return (
                <g
                  key={`divider-${leftCategory.categoryId}-${rightCategory.categoryId}`}
                  className="group/divider"
                >
                  <line
                    x1={divider.innerPoint.x}
                    y1={divider.innerPoint.y}
                    x2={divider.outerPoint.x}
                    y2={divider.outerPoint.y}
                    stroke="var(--background)"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  <line
                    x1={divider.innerPoint.x}
                    y1={divider.innerPoint.y}
                    x2={divider.outerPoint.x}
                    y2={divider.outerPoint.y}
                    stroke="currentColor"
                    strokeWidth={isDraggingThis ? 2.5 : 2}
                    strokeOpacity={isDraggingThis ? 0.9 : 0.45}
                    strokeLinecap="round"
                    className="text-foreground transition-opacity group-hover/divider:stroke-[2.5] group-hover/divider:opacity-90"
                  />

                  <line
                    x1={divider.innerPoint.x}
                    y1={divider.innerPoint.y}
                    x2={divider.outerPoint.x}
                    y2={divider.outerPoint.y}
                    stroke="transparent"
                    strokeWidth={16}
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(event) => {
                      if (!onAdjustBoundary) {
                        return;
                      }
                      event.preventDefault();
                      event.stopPropagation();
                      event.currentTarget.setPointerCapture(event.pointerId);

                      setDragState({
                        dividerIndex: divider.index,
                        leftIndex: divider.leftIndex,
                        rightIndex: divider.rightIndex,
                        startPointerAngle: getPointerAngleFromEvent(
                          event.clientX,
                          event.clientY,
                        ),
                        initialLeftBps: leftCategory.percentageBps,
                        initialRightBps: rightCategory.percentageBps,
                      });
                    }}
                    onPointerMove={(event) => {
                      if (
                        !dragState ||
                        dragState.dividerIndex !== divider.index ||
                        !onAdjustBoundary
                      ) {
                        return;
                      }
                      const currentAngle = getPointerAngleFromEvent(
                        event.clientX,
                        event.clientY,
                      );
                      const deltaDeg = shortestAngularDelta(
                        dragState.startPointerAngle,
                        currentAngle,
                      );
                      const rawDeltaBps =
                        (deltaDeg / 360) * PERCENTAGE_TOTAL_UNITS;
                      const snappedDeltaBps =
                        Math.round(rawDeltaBps / PERCENTAGE_ONE_PERCENT) *
                        PERCENTAGE_ONE_PERCENT;

                      const minDelta =
                        MIN_CATEGORY_PERCENTAGE - dragState.initialLeftBps;
                      const maxDelta =
                        dragState.initialRightBps - MIN_CATEGORY_PERCENTAGE;
                      const clampedDelta = Math.max(
                        minDelta,
                        Math.min(maxDelta, snappedDeltaBps),
                      );

                      const nextLeftBps =
                        dragState.initialLeftBps + clampedDelta;
                      const nextRightBps =
                        dragState.initialRightBps - clampedDelta;

                      if (
                        nextLeftBps !== leftCategory.percentageBps ||
                        nextRightBps !== rightCategory.percentageBps
                      ) {
                        onAdjustBoundary(
                          dragState.leftIndex,
                          dragState.rightIndex,
                          nextLeftBps,
                          nextRightBps,
                        );
                      }
                    }}
                    onPointerUp={() => setDragState(null)}
                    onPointerCancel={() => setDragState(null)}
                  />

                  {canInsert ? (
                    /* biome-ignore lint/a11y/useSemanticElements: <button> is invalid inside <svg>; polar insert control uses button semantics */
                    <g
                      role="button"
                      tabIndex={0}
                      aria-label={t("insertCategoryAriaLabel", {
                        left: leftCategory.name,
                        right: rightCategory.name,
                      })}
                      className={cn(
                        "cursor-pointer opacity-0 transition-opacity outline-none group-hover/divider:opacity-100 focus-visible:opacity-100",
                        isDraggingThis && "opacity-100",
                      )}
                      onClick={(event) => {
                        event.stopPropagation();
                        onInsertAtBoundary?.(divider.index);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          onInsertAtBoundary?.(divider.index);
                        }
                      }}
                    >
                      <circle
                        cx={divider.midPoint.x}
                        cy={divider.midPoint.y}
                        r={10}
                        className="fill-background stroke-primary"
                        strokeWidth={1.5}
                      />
                      <path
                        d={`M ${(divider.midPoint.x - 4).toFixed(2)} ${divider.midPoint.y.toFixed(2)} H ${(divider.midPoint.x + 4).toFixed(2)} M ${divider.midPoint.x.toFixed(2)} ${(divider.midPoint.y - 4).toFixed(2)} V ${(divider.midPoint.y + 4).toFixed(2)}`}
                        stroke="currentColor"
                        strokeWidth={1.75}
                        strokeLinecap="round"
                        className="text-primary"
                      />
                    </g>
                  ) : null}
                </g>
              );
            })
          : null}
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
        <span className="line-clamp-2 text-xs font-medium text-muted-foreground">
          {centerTitle}
        </span>
        <span
          className={cn(
            "mt-1 font-mono text-xl font-semibold tracking-tight tabular-nums sm:text-2xl",
            isNegativeCenter ? "text-destructive" : "text-foreground",
          )}
        >
          {formatMinorUnitsAsCurrency(centerAmountMinor, currencyCode, locale)}
        </span>
        <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">
          {centerSubtitle}
        </span>
      </div>
    </div>
  );
}
