import type { ReactNode, SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const DASH_ICONS = {
  search: () => (
    <Icon>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m20 20-4.5-4.5" />
    </Icon>
  ),
  megaphone: () => (
    <Icon>
      <path d="M4 11v2a2 2 0 0 0 2 2h1l9 4V5l-9 4H6a2 2 0 0 0-2 2Z" />
      <path d="M10 15.3V19a1.5 1.5 0 0 0 3 0v-2" />
    </Icon>
  ),
  compass: () => (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.8 9.2 13 13l-3.8 1.8L11 11l3.8-1.8Z" />
    </Icon>
  ),
  clock: () => (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  ),
  checklist: () => (
    <Icon>
      <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" />
      <path d="M8.5 12.5 11 15l5-5.5" />
    </Icon>
  ),
  target: () => (
    <Icon>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.6" fill="currentColor" />
    </Icon>
  ),
  gauge: () => (
    <Icon>
      <path d="M4 15.5a8 8 0 1 1 16 0" />
      <path d="M12 15.5 15.3 10" />
    </Icon>
  ),
  chat: () => (
    <Icon>
      <path d="M5 6.5h14a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1H9l-4 3v-3H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Z" />
    </Icon>
  ),
  lightbulb: () => (
    <Icon>
      <path d="M9 18h6M10 21h4M8.5 14.5A5 5 0 1 1 15.5 14.5c-.8.8-1.5 1.5-1.5 2.5h-4c0-1-.7-1.7-1.5-2.5Z" />
    </Icon>
  ),
  flame: () => (
    <Icon>
      <path d="M12 3.5c1 2.5-2.5 3.5-2.5 6.5a2.5 2.5 0 0 0 5 0c.7 1 1 2 1 3a4.5 4.5 0 1 1-9 0c0-3.5 2.5-5 3-7.5.5-1 1-2 2.5-2Z" />
    </Icon>
  ),
  dollar: () => (
    <Icon>
      <path d="M12 3.5v17M16 7.5c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.8 2.5 4 3 4 1.3 4 3-1.8 3-4 3-4-1.3-4-3" />
    </Icon>
  ),
  trendUp: () => (
    <Icon>
      <path d="m4 16 5.5-6 4 4L20 7" />
      <path d="M15 7h5v5" />
    </Icon>
  ),
  dot: () => (
    <svg viewBox="0 0 8 8" className="mt-1 size-2 shrink-0 fill-current" aria-hidden="true">
      <circle cx="4" cy="4" r="4" />
    </svg>
  ),
  warning: () => (
    <Icon>
      <path d="M12 3.5 21.5 20h-19L12 3.5Z" />
      <path d="M12 10v4M12 17h.01" />
    </Icon>
  ),
} satisfies Record<string, () => ReactNode>;

export type DashIconName = keyof typeof DASH_ICONS;
