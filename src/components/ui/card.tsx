import * as React from "react";
import { cn } from "@/lib/cn";

export function Card({
  className,
  interactive,
  flat,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  /** Hover lift + accent glow — for clickable/feature cards (pricing,
   * feature grids), not data-display cards throughout the dashboard. */
  interactive?: boolean;
  /** Drops the glass sheen/blur/glow treatment for a plain bordered
   * surface — for screens that want a flatter, crisper look than the
   * rest of the app's glassmorphic default. */
  flat?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-card)] p-5",
        flat ? "shadow-sm" : "glass-sheen shadow-[var(--shadow-glass)] backdrop-blur-2xl",
        interactive &&
          "transition-all duration-300 hover:-translate-y-1 hover:border-[var(--color-accent)]/50 hover:shadow-[var(--shadow-glow)]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-6 space-y-2", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h1
      className={cn(
        "text-2xl font-light tracking-tight text-[var(--color-text-primary)]",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-sm text-[var(--color-text-secondary)]", className)}
      {...props}
    />
  );
}
