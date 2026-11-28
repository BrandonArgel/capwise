"use client";

import { useTranslations } from "next-intl";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";

const FAQ_ITEM_KEYS = [
  "creditCards",
  "msi",
  "customization",
  "currenciesRtl",
  "privacyExport",
] as const;

export function LandingFaq() {
  const t = useTranslations("pages.landing.faq");

  return (
    <section
      id="faq"
      className="mx-auto w-full max-w-3xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mb-10 flex flex-col items-start gap-3 text-start sm:items-center sm:text-center">
        <Badge variant="secondary">{t("badge")}</Badge>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <Accordion
        defaultExpandedKeys={["creditCards"]}
        className="rounded-xl border border-border bg-card px-5 py-2 text-start"
      >
        {FAQ_ITEM_KEYS.map((key) => (
          <AccordionItem key={key} id={key}>
            <AccordionTrigger className="py-4 text-start text-sm font-medium sm:text-base **:data-[slot=accordion-trigger-icon]:ms-auto **:data-[slot=accordion-trigger-icon]:ml-0">
              {t(`items.${key}.question`)}
            </AccordionTrigger>
            <AccordionContent className="pb-4 text-start text-sm leading-relaxed text-muted-foreground">
              {t(`items.${key}.answer`)}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
