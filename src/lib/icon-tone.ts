// Purely decorative color rotation for feature icons (sidebar nav, Dashboard
// KPI tiles, Quick Actions) — see globals.css's --color-icon-blue/-violet
// comment. Unlike success/warning/error these carry no status meaning, so
// they're never reused for anything a user needs to read as "this failed" or
// "this succeeded" — just visual variety across an otherwise flat, monochrome
// UI (docs/outrun/01 "small feature-icon accents").
export const ICON_TONES = ["blue", "violet", "success", "warning"] as const;
export type IconTone = (typeof ICON_TONES)[number];

// Tailwind's build-time scanner only picks up class names it can find as
// complete, literal text in source — a template-literal class name built
// from an interpolated variable (e.g. `text-[var(${someVar})]`) never
// appears as that exact string anywhere, so no CSS gets generated for it.
// Each tone's full class string must therefore be written out literally
// here, not assembled from a shared `--color-icon-${tone}` fragment.
const ICON_TONE_TEXT: Record<IconTone, string> = {
  blue: "text-[var(--color-icon-blue)]",
  violet: "text-[var(--color-icon-violet)]",
  success: "text-[var(--color-success)]",
  warning: "text-[var(--color-warning)]",
};

const ICON_TONE_BG: Record<IconTone, string> = {
  blue: "bg-[var(--color-icon-blue)]/15",
  violet: "bg-[var(--color-icon-violet)]/15",
  success: "bg-[var(--color-success)]/15",
  warning: "bg-[var(--color-warning)]/15",
};

export function iconToneText(tone: IconTone): string {
  return ICON_TONE_TEXT[tone];
}

export function iconToneBg(tone: IconTone): string {
  return ICON_TONE_BG[tone];
}
