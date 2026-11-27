"use client";

import { useEffect, useRef } from "react";
import { motion, useInView, useMotionValue, useSpring, useReducedMotion } from "framer-motion";

// docs/outrun/01 "facts... more life" — a number that counts up from 0 the
// moment it scrolls into view, instead of just appearing. Renders the
// final value immediately under prefers-reduced-motion.
export function CountUp({
  value,
  prefix = "",
  suffix = "",
  className = "",
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduceMotion = useReducedMotion();
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { stiffness: 60, damping: 20 });

  useEffect(() => {
    if (inView) motionValue.set(value);
  }, [inView, value, motionValue]);

  useEffect(() => {
    return spring.on("change", (v) => {
      if (ref.current) ref.current.textContent = `${prefix}${Math.round(v).toLocaleString()}${suffix}`;
    });
  }, [spring, prefix, suffix]);

  if (reduceMotion) {
    return (
      <span className={className}>
        {prefix}
        {value.toLocaleString()}
        {suffix}
      </span>
    );
  }

  return (
    // The real value, not a hardcoded 0 — this is what SSR output, no-JS
    // crawlers, and link-preview scrapers actually see, and what stays on
    // screen permanently if the IntersectionObserver below never fires
    // (slow JS, a hydration hiccup). It used to render a literal "0" here
    // and rely entirely on the imperative effect below to ever correct it
    // — which, for pricing, meant a visitor could be shown "$0" with no
    // way for that to ever become the real price. The spring still
    // animates up from 0 once `inView` fires; this only fixes what's
    // shown before/absent that.
    <motion.span ref={ref} className={className}>
      {prefix}
      {value.toLocaleString()}
      {suffix}
    </motion.span>
  );
}
