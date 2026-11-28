"use client";

import type React from "react";
import { I18nProvider, RouterProvider } from "react-aria-components";
import { useRouter } from "@/shared/i18n/navigation";

declare module "react-aria-components" {
  interface RouterConfig {
    routerOptions: NonNullable<
      Parameters<ReturnType<typeof useRouter>["push"]>[1]
    >;
  }
}

export function ReactAriaProvider({
  children,
  locale,
}: {
  children: React.ReactNode;
  locale: string;
}) {
  const router = useRouter();

  return (
    <I18nProvider locale={locale}>
      <RouterProvider
        navigate={(path, routerOptions) => router.push(path, routerOptions)}
      >
        {children}
      </RouterProvider>
    </I18nProvider>
  );
}
