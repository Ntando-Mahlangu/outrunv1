"use client";

import { usePathname } from "next/navigation";
import { GenerativeLattice } from "@/components/motion/backgrounds";

// The Dashboard asked for a flat, plain canvas (no lattice, no ambient
// glow) to match a specific reference design — every other authenticated
// page keeps the app shell's usual generative-background treatment,
// which this component renders for.
export function AppShellBackground() {
  const pathname = usePathname();
  if (pathname === "/dashboard") return null;

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-0 opacity-40 print:hidden">
        <GenerativeLattice />
      </div>
      <div
        className="pointer-events-none fixed inset-0 z-0 print:hidden"
        style={{
          background:
            "radial-gradient(1100px circle at 12% -10%, color-mix(in srgb, var(--color-accent) 32%, transparent), transparent 60%)," +
            "radial-gradient(900px circle at 100% 15%, color-mix(in srgb, var(--color-accent-2) 26%, transparent), transparent 55%)," +
            "radial-gradient(1000px circle at 25% 105%, color-mix(in srgb, var(--color-accent) 20%, transparent), transparent 60%)",
        }}
      />
    </>
  );
}
