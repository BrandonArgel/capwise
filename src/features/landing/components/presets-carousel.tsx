"use client";

import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type BudgetPresetId,
  getBudgetPresetById,
} from "@/features/budget-periods/constants/budget-presets";
import { formatPercentageUnits } from "@/features/budget-periods/lib/budget-percentage-math";
import type { Direction } from "@/shared/i18n/direction";
import { Link } from "@/shared/i18n/navigation";
import { Badge } from "@/shared/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/shared/ui/carousel";

interface PresetsCarouselProps {
  direction: Direction;
  isAuthenticated: boolean;
}

const ORDERED_PRESET_IDS: readonly BudgetPresetId[] = [
  "50_30_20",
  "60_20_10_10",
  "50_25_15_10",
  "70_20_10",
  "60_20_20",
  "80_20",
];

export function PresetsCarousel({
  direction,
  isAuthenticated,
}: PresetsCarouselProps) {
  const t = useTranslations("pages.landing.presets");
  const tItems = useTranslations("pages.landing.presetItems");

  return (
    <section
      id="presets"
      className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <Carousel
        opts={{ align: "start", direction }}
        className="flex flex-col gap-8"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex max-w-2xl flex-col items-start gap-2.5 text-start">
            <Badge variant="secondary">{t("badge")}</Badge>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {t("title")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("subtitle")}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <CarouselPrevious
              aria-label={t("previousLabel")}
              className="static m-0 translate-y-0 [&>svg]:rtl:rotate-180"
            />
            <CarouselNext
              aria-label={t("nextLabel")}
              className="static m-0 translate-y-0 [&>svg]:rtl:rotate-180"
            />
          </div>
        </div>

        <CarouselContent>
          {ORDERED_PRESET_IDS.map((presetId) => {
            const preset = getBudgetPresetById(presetId);
            return (
              <CarouselItem
                key={preset.id}
                className="basis-full md:basis-1/2 lg:basis-1/3"
              >
                <Card className="flex h-full flex-col transition-colors hover:border-primary/40">
                  <CardHeader className="gap-2 text-start">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant="secondary"
                        className="font-mono tabular-nums"
                      >
                        {preset.ratio}
                      </Badge>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {t("bucketsCount", { count: preset.items.length })}
                      </span>
                    </div>
                    <CardTitle className="text-lg">
                      {t(`cards.${preset.id}.name`)}
                    </CardTitle>
                    <CardDescription>
                      {t(`cards.${preset.id}.bestFor`)}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col gap-4 text-start">
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      {preset.items.map((item) => (
                        <div
                          key={item.id}
                          className={item.colorClass}
                          style={{
                            width: `${formatPercentageUnits(item.percentageBps)}%`,
                          }}
                        />
                      ))}
                    </div>

                    <ul className="flex flex-col gap-2">
                      {preset.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              aria-hidden="true"
                              className={`size-2 shrink-0 rounded-full ${item.colorClass}`}
                            />
                            <span className="truncate text-muted-foreground">
                              {tItems(item.id)}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono font-medium text-foreground tabular-nums">
                            {formatPercentageUnits(item.percentageBps)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>

                  <CardFooter className="mt-auto border-t border-border/60 pt-4">
                    <Link
                      href={isAuthenticated ? "/budgets" : "/register"}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
                    >
                      <span>
                        {isAuthenticated
                          ? t("cardCtaAuthenticated")
                          : t("cardCta")}
                      </span>
                      <ArrowRightIcon
                        className="size-3.5 rtl:rotate-180"
                        aria-hidden="true"
                      />
                    </Link>
                  </CardFooter>
                </Card>
              </CarouselItem>
            );
          })}
        </CarouselContent>
      </Carousel>
    </section>
  );
}
