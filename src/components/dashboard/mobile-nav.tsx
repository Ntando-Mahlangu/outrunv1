"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { SignOutButton } from "@/components/sign-out-button";

// The sidebar <aside> in (app)/layout.tsx is `hidden sm:block` — below the
// sm breakpoint there's no nav at all, so this is the only way to reach any
// section of the app on a phone. Lives in the header as a hamburger button;
// opens a slide-in drawer holding the same SidebarNav used on desktop.
export function MobileNav({ openOpportunityCount }: { openOpportunityCount?: number }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const [prevPathname, setPrevPathname] = useState(pathname);

  // The drawer portals to document.body (see below), which only exists on
  // the client — this gates that until after hydration, a one-time read of
  // "are we past hydration" rather than state synchronized from a prop.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  // Close on navigation — otherwise the drawer stays open over the new page.
  // Adjusted during render (not an effect) per React's guidance for state
  // that depends on a prop changing: https://react.dev/learn/you-might-not-need-an-effect
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        className="flex size-9 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-card)] hover:text-[var(--color-text-primary)] sm:hidden"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
          <path
            d="M4 6h16M4 12h16M4 18h16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {open &&
        mounted &&
        createPortal(
          // Portaled to <body> rather than rendered inline: the header this
          // button lives in has backdrop-blur-2xl, and a backdrop-filter (or
          // transform/filter) on an ancestor makes IT the containing block
          // for `position: fixed` descendants instead of the viewport — so
          // rendered inline, this drawer was clipped to the header's own
          // 64px height rather than covering the screen.
          <div
            className="fixed inset-0 z-50 sm:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
          >
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <div className="glass-sheen relative flex h-full w-72 max-w-[82vw] flex-col gap-6 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-glass-menu)] p-4 pt-6 shadow-[var(--shadow-glass)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
                  Menu
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex size-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-secondary)] hover:bg-[var(--color-card)] hover:text-[var(--color-text-primary)]"
                >
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
                    <path
                      d="M6 6l12 12M18 6L6 18"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
              <SidebarNav openOpportunityCount={openOpportunityCount} />
              <div className="mt-auto border-t border-[var(--color-border)] pt-4">
                <SignOutButton />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
