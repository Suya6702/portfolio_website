import { useEffect, useRef, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/·—";

interface ScrambleTextProps {
  text: string;
  start?: boolean;
  /** When true, automatically triggers once when the element scrolls into view */
  triggerOnView?: boolean;
  delayMs?: number;
  durationMs?: number;
  className?: string;
  onComplete?: () => void;
}

export function ScrambleText({
  text,
  start = true,
  triggerOnView = false,
  delayMs = 0,
  durationMs = 850,
  className,
  onComplete,
}: ScrambleTextProps) {
  const wrapperRef = useRef<HTMLSpanElement | null>(null);
  const hasPlayedRef = useRef(false);

  const [inViewStarted, setInViewStarted] = useState<boolean>(() => {
    if (!triggerOnView) return true;
    if (typeof window !== "undefined") {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    return false;
  });

  const [output, setOutput] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return text;
    }
    return text.replace(/[^\s]/g, "\u00A0");
  });

  // Trigger exactly once when scrolled into view
  useEffect(() => {
    if (!triggerOnView || inViewStarted) return;
    const el = wrapperRef.current;
    if (!el) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setInViewStarted(true);
      setOutput(text);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInViewStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [triggerOnView, inViewStarted, text]);

  const shouldRun = triggerOnView ? inViewStarted && start : start;

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      hasPlayedRef.current = true;
      setOutput(text);
      if (shouldRun) onComplete?.();
      return;
    }

    if (!shouldRun) {
      if (!hasPlayedRef.current) {
        setOutput(text.replace(/[^\s]/g, "\u00A0"));
      }
      return;
    }

    // Play strictly once when triggerOnView is enabled
    if (triggerOnView && hasPlayedRef.current) {
      return;
    }
    hasPlayedRef.current = true;

    let rafId = 0;
    let timeoutId = 0;
    let finished = false;
    const chars = Array.from(text);

    const run = () => {
      const startTime = performance.now();

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 2.2);
        const lockedCount = Math.floor(eased * chars.length);

        const next = chars
          .map((ch, i) => {
            if (ch === " " || ch === "\n") return ch;
            if (i < lockedCount) return ch;
            if (i <= lockedCount + 5) {
              return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
            }
            return "\u00A0";
          })
          .join("");

        setOutput(next);

        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else if (!finished) {
          finished = true;
          setOutput(text);
          onComplete?.();
        }
      };

      rafId = requestAnimationFrame(tick);
    };

    if (delayMs > 0) {
      timeoutId = window.setTimeout(run, delayMs);
    } else {
      run();
    }

    return () => {
      window.clearTimeout(timeoutId);
      cancelAnimationFrame(rafId);
    };
  }, [text, shouldRun, triggerOnView, delayMs, durationMs, onComplete]);

  // Zero-CLS grid stack: invisible final text locks exact width, line wraps & height
  return (
    <span
      ref={wrapperRef}
      aria-label={text}
      className={`inline-grid max-w-full align-baseline ${className ?? ""}`}
    >
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 select-none">
        {text}
      </span>
      <span aria-hidden="true" className="col-start-1 row-start-1">
        {output}
      </span>
    </span>
  );
}
