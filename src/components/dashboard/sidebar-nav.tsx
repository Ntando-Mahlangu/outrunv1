"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode, type SVGProps } from "react";
import { cn } from "@/lib/cn";
import { iconToneText, type IconTone } from "@/lib/icon-tone";

function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-[1.1rem] shrink-0"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

const ICONS: Record<string, () => ReactNode> = {
  dashboard: () => (
    <Icon>
      <path d="M4 11.5 12 4l8 7.5M6 10v9h12v-9" />
    </Icon>
  ),
  opportunities: () => (
    <Icon>
      <path d="M9 18h6M10 21h4M8.5 14.5A5 5 0 1 1 15.5 14.5c-.8.8-1.5 1.5-1.5 2.5h-4c0-1-.7-1.7-1.5-2.5Z" />
    </Icon>
  ),
  blueprint: () => (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.8 9.2 13 13l-3.8 1.8L11 11l3.8-1.8Z" />
    </Icon>
  ),
  tasks: () => (
    <Icon>
      <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" />
      <path d="M8.5 12.5 11 15l5-5.5" />
    </Icon>
  ),
  goals: () => (
    <Icon>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.6" fill="currentColor" />
    </Icon>
  ),
  prospects: () => (
    <Icon>
      <circle cx="12" cy="8.5" r="3.2" />
      <path d="M5.5 19.5c1-3.3 3.6-5 6.5-5s5.5 1.7 6.5 5" />
    </Icon>
  ),
  campaigns: () => (
    <Icon>
      <path d="M4 11v2a2 2 0 0 0 2 2h1l9 4V5l-9 4H6a2 2 0 0 0-2 2Z" />
      <path d="M10 15.3V19a1.5 1.5 0 0 0 3 0v-2" />
    </Icon>
  ),
  "growth-partner": () => (
    <Icon>
      <path d="M12 3.5 13.6 9l5.4 1.6-5.4 1.6-1.6 5.5-1.6-5.5L5 10.6 10.4 9Z" />
    </Icon>
  ),
  memory: () => (
    <Icon>
      <ellipse cx="12" cy="6" rx="7" ry="2.8" />
      <path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6" />
      <path d="M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6" />
    </Icon>
  ),
  team: () => (
    <Icon>
      <circle cx="9" cy="8.5" r="2.8" />
      <path d="M3.5 19c.8-2.8 3-4.3 5.5-4.3s4.7 1.5 5.5 4.3" />
      <circle cx="17" cy="9.5" r="2.2" />
      <path d="M15.3 14.9c1.9.4 3.3 1.7 3.9 4.1" />
    </Icon>
  ),
};

// docs/outrun/04 "Left Sidebar" lists many future sections (Prospects,
// Campaigns, Outreach, Growth Reviews, AI Memory...). Per "FUTURE MODULE
// PLACEHOLDERS — reserve dashboard locations, do not build them now", we
// only list routes that exist today; add entries here as each ships.
const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", tone: "blue" },
  { href: "/opportunities", label: "Opportunities", icon: "opportunities", tone: "warning" },
  { href: "/blueprint", label: "Growth Blueprint", icon: "blueprint", tone: "violet" },
  { href: "/tasks", label: "Tasks", icon: "tasks", tone: "success" },
  { href: "/goals", label: "Goals", icon: "goals", tone: "blue" },
] as const satisfies readonly { href: string; label: string; icon: string; tone: IconTone }[];

// A second, labelled group for the day-to-day lead-gen workspace tools —
// kept visually distinct from the Mission Control items above, which are
// about the business as a whole rather than one specific workflow.
const WORKSPACE_NAV_ITEMS = [
  { href: "/prospects", label: "Prospects", icon: "prospects", tone: "violet" },
  { href: "/campaigns", label: "Campaigns", icon: "campaigns", tone: "warning" },
  { href: "/growth-partner", label: "Growth Partner", icon: "growth-partner", tone: "success" },
  { href: "/memory", label: "AI Memory", icon: "memory", tone: "blue" },
  { href: "/settings/team", label: "Team", icon: "team", tone: "violet" },
] as const satisfies readonly { href: string; label: string; icon: string; tone: IconTone }[];

// Grouped separately under a "Settings" label rather than flattened in with
// everything above — these are the configure-once, check-rarely pages.
const SETTINGS_NAV_ITEMS = [
  { href: "/seo", label: "SEO" },
  { href: "/settings/security", label: "Security" },
  { href: "/settings/webhooks", label: "Webhooks" },
  { href: "/settings/api-keys", label: "API Keys" },
  { href: "/settings/brand-voice", label: "Brand Voice" },
  { href: "/billing", label: "Billing" },
];

function NavLink({
  href,
  label,
  pathname,
  icon,
  tone,
  badge,
}: {
  href: string;
  label: string;
  pathname: string;
  icon?: string;
  tone?: IconTone;
  badge?: number;
}) {
  const active = pathname === href || pathname.startsWith(`${href}/`);
  const renderIcon = icon ? ICONS[icon] : undefined;
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors duration-100",
        active
          ? "bg-[var(--color-bg-secondary)] font-semibold text-[var(--color-text-primary)]"
          : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]/60 hover:text-[var(--color-text-primary)]",
      )}
    >
      {renderIcon && <span className={tone && iconToneText(tone)}>{renderIcon()}</span>}
      {label}
      {Boolean(badge) && (
        <span className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-xs font-semibold text-[var(--color-accent-foreground)]">
          {badge}
        </span>
      )}
    </Link>
  );
}

export function SidebarNav({ openOpportunityCount }: { openOpportunityCount?: number }) {
  const pathname = usePathname();
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <nav className="space-y-6">
      <div className="space-y-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.href}
            {...item}
            pathname={pathname}
            badge={item.href === "/opportunities" ? openOpportunityCount : undefined}
          />
        ))}
      </div>

      <div className="space-y-1">
        <p className="px-3 text-xs font-medium tracking-wider text-[var(--color-text-muted)] uppercase">
          Workspace
        </p>
        {WORKSPACE_NAV_ITEMS.map((item) => (
          <NavLink key={item.href} {...item} pathname={pathname} />
        ))}
      </div>

      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setSettingsOpen((open) => !open)}
          aria-expanded={settingsOpen}
          className="flex w-full items-center justify-between rounded-[var(--radius-md)] px-3 py-1 text-xs font-medium uppercase tracking-wider text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text-secondary)]"
        >
          Settings
          <svg
            viewBox="0 0 24 24"
            className={cn("size-3.5 transition-transform duration-150", settingsOpen && "rotate-180")}
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6 9l6 6 6-6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {settingsOpen && (
          <div className="space-y-1">
            {SETTINGS_NAV_ITEMS.map((item) => (
              <NavLink key={item.href} {...item} pathname={pathname} />
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
