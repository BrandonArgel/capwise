"use client";

import { useTheme } from "@teispace/next-themes";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  GlobeIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SettingsIcon,
  SunIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { signOut } from "@/shared/auth/auth-client";
import { ACCENT_COLORS } from "@/shared/config/colors";
import { usePathname, useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { useAccent } from "@/shared/providers/accent-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/collapsible";
import { Popover, PopoverTrigger } from "@/shared/ui/popover";
import { Separator } from "@/shared/ui/separator";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/ui/sidebar";

type PreferencesSection = "theme" | "accent" | "language";

interface UserPreferencesPopoverProps {
  locale: Locale;
  user: {
    name: string;
    email: string;
    image?: string | null;
  };
}

const LANGUAGE_OPTIONS: ReadonlyArray<{
  locale: Locale;
  prefix: string;
  label: string;
}> = [
  { locale: "en-US", prefix: "en", label: "English" },
  { locale: "es-MX", prefix: "es", label: "Español" },
  { locale: "ar-SA", prefix: "ar", label: "العربية" },
];

const THEME_OPTIONS = [
  { key: "light", icon: SunIcon },
  { key: "dark", icon: MoonIcon },
  { key: "system", icon: MonitorIcon },
] as const;

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "U";
  }
  if (parts.length === 1) {
    return (parts[0]?.slice(0, 2) ?? "U").toUpperCase();
  }
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export function UserPreferencesPopover({
  locale,
  user,
}: UserPreferencesPopoverProps) {
  const t = useTranslations("common.navigation.userMenu");
  const tNav = useTranslations("common.navigation");
  const tActions = useTranslations("common.actions");
  const tDashboardErrors = useTranslations("pages.dashboard.errors");
  const router = useRouter();
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const { theme, setTheme } = useTheme();
  const { color: accentColor, setColor: setAccentColor } = useAccent();

  const [isOpen, setIsOpen] = useState(false);
  const [openSection, setOpenSection] = useState<PreferencesSection | null>(
    "theme",
  );
  const [isSigningOut, setIsSigningOut] = useState(false);

  const initials = getUserInitials(user.name);
  const activeLanguagePrefix = locale.split("-")[0]?.toLowerCase() ?? "en";
  const isSettingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/");

  async function handleSignOut() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    try {
      const result = await signOut();
      if (result?.error) {
        toast.error(tDashboardErrors("signOut"));
        return;
      }

      setIsOpen(false);
      router.push("/login");
      router.refresh();
    } catch {
      toast.error(tDashboardErrors("signOut"));
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
          <SidebarMenuButton
            size="lg"
            className="data-[open]:bg-sidebar-accent data-[open]:text-sidebar-accent-foreground"
            tooltip={user.name}
          >
            <Avatar size="default" className="rounded-lg">
              {user.image ? (
                <AvatarImage src={user.image} alt={user.name} />
              ) : null}
              <AvatarFallback className="rounded-lg bg-primary/15 text-xs font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-start text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {user.email}
              </span>
            </div>
            <ChevronsUpDownIcon className="ms-auto size-4 shrink-0 text-muted-foreground" />
          </SidebarMenuButton>

          <Popover placement="top start" className="w-64 p-2">
            <div className="flex items-center gap-2.5 px-2 py-1.5 text-start">
              <Avatar size="default" className="rounded-lg">
                {user.image ? (
                  <AvatarImage src={user.image} alt={user.name} />
                ) : null}
                <AvatarFallback className="rounded-lg bg-primary/15 text-xs font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 text-start text-sm leading-tight">
                <span className="truncate font-semibold text-foreground">
                  {user.name}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </div>
            </div>

            <Separator />

            <Button
              type="button"
              variant={isSettingsActive ? "secondary" : "ghost"}
              size="sm"
              className={cn(
                "w-full justify-start gap-2 px-2",
                isSettingsActive && "font-medium text-foreground",
              )}
              onPress={() => {
                setIsOpen(false);
                router.push("/settings");
                if (isMobile) {
                  setOpenMobile(false);
                }
              }}
            >
              <SettingsIcon
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{tNav("items.settings")}</span>
            </Button>

            <Separator />

            <div className="flex flex-col">
              <Collapsible
                isExpanded={openSection === "theme"}
                onExpandedChange={(expanded) =>
                  setOpenSection(expanded ? "theme" : null)
                }
              >
                <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-muted">
                  <span className="flex items-center gap-2">
                    <SunIcon
                      className="size-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>{t("theme")}</span>
                  </span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={cn(
                      "size-3.5 text-muted-foreground transition-transform",
                      openSection === "theme" && "rotate-180",
                    )}
                  />
                </CollapsibleTrigger>
                <CollapsibleContent className="flex flex-col gap-0.5 ps-2 pt-1 pb-1">
                  {THEME_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const isSelected = (theme ?? "system") === option.key;
                    return (
                      <Button
                        key={option.key}
                        type="button"
                        variant={isSelected ? "secondary" : "ghost"}
                        size="sm"
                        className="w-full justify-between px-2"
                        onPress={() => setTheme(option.key)}
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="size-3.5" aria-hidden="true" />
                          <span>{t(`themes.${option.key}`)}</span>
                        </span>
                        {isSelected ? (
                          <CheckIcon className="size-3.5" aria-hidden="true" />
                        ) : null}
                      </Button>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>

              <Collapsible
                isExpanded={openSection === "accent"}
                onExpandedChange={(expanded) =>
                  setOpenSection(expanded ? "accent" : null)
                }
              >
                <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-muted">
                  <span className="flex items-center gap-2">
                    <PaletteIcon
                      className="size-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>{t("accentColor")}</span>
                  </span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={cn(
                      "size-3.5 text-muted-foreground transition-transform",
                      openSection === "accent" && "rotate-180",
                    )}
                  />
                </CollapsibleTrigger>
                <CollapsibleContent className="flex max-h-40 flex-col gap-0.5 overflow-y-auto ps-2 pt-1 pb-1">
                  {ACCENT_COLORS.map((swatch) => {
                    const isSelected = accentColor === swatch.key;
                    return (
                      <Button
                        key={swatch.key}
                        type="button"
                        variant={isSelected ? "secondary" : "ghost"}
                        size="sm"
                        className="w-full justify-between px-2"
                        onPress={() => setAccentColor(swatch.key)}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-3 shrink-0 rounded-full",
                              swatch.previewClass,
                            )}
                          />
                          <span>{t(`accents.${swatch.key}`)}</span>
                        </span>
                        {isSelected ? (
                          <CheckIcon className="size-3.5" aria-hidden="true" />
                        ) : null}
                      </Button>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>

              <Collapsible
                isExpanded={openSection === "language"}
                onExpandedChange={(expanded) =>
                  setOpenSection(expanded ? "language" : null)
                }
              >
                <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-muted">
                  <span className="flex items-center gap-2">
                    <GlobeIcon
                      className="size-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>{t("language")}</span>
                  </span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={cn(
                      "size-3.5 text-muted-foreground transition-transform",
                      openSection === "language" && "rotate-180",
                    )}
                  />
                </CollapsibleTrigger>
                <CollapsibleContent className="flex flex-col gap-0.5 ps-2 pt-1 pb-1">
                  {LANGUAGE_OPTIONS.map((option) => {
                    const isSelected =
                      locale === option.locale ||
                      activeLanguagePrefix === option.prefix;
                    return (
                      <Button
                        key={option.locale}
                        type="button"
                        variant={isSelected ? "secondary" : "ghost"}
                        size="sm"
                        className="w-full justify-between px-2"
                        onPress={() => {
                          setIsOpen(false);
                          router.replace(pathname, { locale: option.locale });
                        }}
                      >
                        <span>{option.label}</span>
                        {isSelected ? (
                          <CheckIcon className="size-3.5" aria-hidden="true" />
                        ) : null}
                      </Button>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>
            </div>

            <Separator />

            <Button
              type="button"
              variant="ghost"
              size="sm"
              isDisabled={isSigningOut}
              className="w-full justify-start gap-2 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onPress={handleSignOut}
            >
              <LogOutIcon className="size-4" aria-hidden="true" />
              <span>
                {isSigningOut ? tActions("signingOut") : tActions("signOut")}
              </span>
            </Button>
          </Popover>
        </PopoverTrigger>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
