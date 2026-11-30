"use client";

import {
  CalendarClockIcon,
  LandmarkIcon,
  LayoutDashboardIcon,
  PieChartIcon,
  PiggyBankIcon,
  TrendingDownIcon,
  WalletIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { UserPreferencesPopover } from "@/shared/components/user-preferences-popover";
import type { Direction } from "@/shared/i18n/direction";
import { usePathname, useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { Badge } from "@/shared/ui/badge";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/shared/ui/sidebar";

interface AppSidebarProps {
  locale: Locale;
  direction: Direction;
  baseCurrency: string;
  user: {
    name: string;
    email: string;
    image?: string | null;
  };
}

const ACTIVE_NAV_ITEMS = [
  {
    key: "dashboard",
    href: "/dashboard",
    icon: LayoutDashboardIcon,
  },
  {
    key: "accounts",
    href: "/accounts",
    icon: WalletIcon,
  },
  {
    key: "budgets",
    href: "/budgets",
    icon: PieChartIcon,
  },
  {
    key: "installments",
    href: "/installments",
    icon: CalendarClockIcon,
  },
  {
    key: "sinkingFunds",
    href: "/sinking-funds",
    icon: PiggyBankIcon,
  },
  {
    key: "debts",
    href: "/debts",
    icon: TrendingDownIcon,
  },
] as const;

export function AppSidebar({
  locale,
  direction,
  baseCurrency,
  user,
}: AppSidebarProps) {
  const t = useTranslations("common.navigation");
  const pathname = usePathname();
  const router = useRouter();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <Sidebar
      side={direction === "rtl" ? "right" : "left"}
      dir={direction}
      collapsible="icon"
    >
      <SidebarHeader className="px-3 py-3">
        <div className="flex items-center justify-between gap-2 overflow-hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <LandmarkIcon className="size-4" aria-hidden="true" />
            </div>
            <div className="grid min-w-0 text-start leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
                Capwise
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {t("workspaceLabel")}
              </span>
            </div>
          </div>

          <Badge
            variant="secondary"
            className="shrink-0 font-mono text-[10px] group-data-[collapsible=icon]:hidden"
          >
            {baseCurrency}
          </Badge>
        </div>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("groups.overview")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {ACTIVE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                const label = t(`items.${item.key}`);

                return (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={label}
                      onPress={() => {
                        router.push(item.href);
                        if (isMobile) {
                          setOpenMobile(false);
                        }
                      }}
                    >
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <UserPreferencesPopover locale={locale} user={user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
