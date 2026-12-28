import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useAnimationControls } from "framer-motion";
import { usePortfolio } from "../../context/PortfolioContext";

const PULL_THRESHOLD = 22;
const MAX_PULL = 40;

/**
 * Vintage Edison Hanging Light Bulb with Interactive Pull-Cord String
 * - Hangs directly from the bottom edge of the Navbar.
 * - Click/tap OR drag the beaded string downward to switch Dark (OFF) <-> Light (ON).
 * - Smooth spring snap-back, pendulum bulb sway, warm light bloom when ON,
 *   and full keyboard & prefers-reduced-motion support.
 */
export function LightBulbToggle() {
  const { theme, toggleTheme } = usePortfolio();
  const isOn = theme === "light";

  const swingControls = useAnimationControls();
  const [pullOffset, setPullOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartYRef = useRef<number | null>(null);
  const hasToggledInDragRef = useRef(false);
  const draggedDistanceRef = useRef(0);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const triggerSwing = useCallback(
    (strength = 1) => {
      if (reducedMotion) return;
      void swingControls.start({
        rotate: [0, -11 * strength, 8 * strength, -5 * strength, 2.5 * strength, -1 * strength, 0],
        transition: { duration: 1.5, ease: "easeOut" },
      });
    },
    [reducedMotion, swingControls]
  );

  const handleClickToggle = useCallback(() => {
    // Skip if user already toggled via downward drag release
    if (draggedDistanceRef.current > 10) {
      draggedDistanceRef.current = 0;
      return;
    }

    if (!reducedMotion) {
      setPullOffset(18);
      window.setTimeout(() => setPullOffset(0), 180);
    }
    toggleTheme();
    triggerSwing(1);
  }, [reducedMotion, toggleTheme, triggerSwing]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragStartYRef.current = e.clientY;
    hasToggledInDragRef.current = false;
    draggedDistanceRef.current = 0;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragStartYRef.current === null) return;
    const rawDelta = Math.max(0, e.clientY - dragStartYRef.current);
    // Gentle rubber-band resistance after crossing threshold
    const easedPull =
      rawDelta <= PULL_THRESHOLD
        ? rawDelta
        : PULL_THRESHOLD + (rawDelta - PULL_THRESHOLD) * 0.45;
    const clamped = Math.min(MAX_PULL, easedPull);
    draggedDistanceRef.current = Math.max(draggedDistanceRef.current, rawDelta);
    setPullOffset(clamped);

    if (rawDelta >= PULL_THRESHOLD && !hasToggledInDragRef.current) {
      hasToggledInDragRef.current = true;
      toggleTheme();
    }
  };

  const handlePointerEnd = () => {
    if (dragStartYRef.current === null) return;
    const moved = draggedDistanceRef.current;
    dragStartYRef.current = null;
    setIsDragging(false);
    setPullOffset(0);

    if (hasToggledInDragRef.current) {
      triggerSwing(1.25);
    } else if (moved > 8) {
      triggerSwing(0.5);
    }
  };

  const cordColor = isOn ? "#7A7067" : "#D6C7C2";
  const socketColor = isOn ? "#8C6828" : "#E5B869";
  const stringLen = 30 + pullOffset;

  return (
    <div className="pointer-events-none fixed right-5 top-0 z-50 flex flex-col items-center sm:right-10">
      {/* Subtle warm radial glow spilling below the bulb when Light Mode (ON) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 h-32 w-32 rounded-full transition-opacity duration-500"
        style={{
          opacity: isOn ? 0.52 : 0,
          background:
            "radial-gradient(circle, rgba(255,214,122,0.75) 0%, rgba(229,184,105,0.22) 44%, transparent 72%)",
          filter: "blur(12px)",
        }}
      />

      {/* Pendulum assembly pivoting right from the navbar ceiling bracket */}
      <motion.div
        animate={swingControls}
        style={{ transformOrigin: "50% 0%" }}
        className="relative flex flex-col items-center"
      >
        {/* Top Mounting Bracket flush with top bar */}
        <div
          aria-hidden="true"
          className="h-2 w-5 rounded-b-sm transition-colors duration-300"
          style={{ backgroundColor: isOn ? "#4E4640" : "#5B3B33" }}
        />

        {/* Braided hanging wire + Edison Bulb */}
        <svg
          width="66"
          height={102 + MAX_PULL}
          viewBox={`0 0 66 ${102 + MAX_PULL}`}
          className="overflow-visible select-none"
          aria-hidden="true"
        >
          {/* Main power cord down to socket */}
          <line
            x1="28"
            y1="0"
            x2="28"
            y2="34"
            stroke={cordColor}
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Brass Ribbed Screw Socket */}
          <rect x="20" y="34" width="16" height="5" rx="1.5" fill={socketColor} />
          <rect x="21" y="40" width="14" height="3.2" rx="1" fill={socketColor} opacity="0.88" />
          <rect x="21" y="44" width="14" height="3.2" rx="1" fill={socketColor} opacity="0.78" />
          <rect x="22" y="48" width="12" height="2.6" rx="1" fill={socketColor} opacity="0.68" />

          {/* Bulb Glass Teardrop */}
          <path
            d="M22 50 C14 55, 11 63, 14 72 C16.5 79, 22 83, 28 83 C34 83, 39.5 79, 42 72 C45 63, 42 55, 34 50 Z"
            fill={isOn ? "#FFF2C2" : "rgba(251, 245, 238, 0.08)"}
            stroke={isOn ? "#D9A441" : "rgba(229, 184, 105, 0.58)"}
            strokeWidth="1.5"
            className="transition-all duration-300"
          />

          {/* Subtle glass specular arc */}
          <path
            d="M17.5 60 C16 64, 16.5 68, 19 72"
            fill="none"
            stroke={isOn ? "rgba(255,255,255,0.85)" : "rgba(251,245,238,0.28)"}
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Tungsten Filament inside bulb */}
          <path
            d="M24 54 L25 65 L26.5 62 L28 66 L29.5 62 L31 65 L32 54"
            fill="none"
            stroke={isOn ? "#F59E0B" : "rgba(214, 199, 194, 0.45)"}
            strokeWidth={isOn ? "1.65" : "1.1"}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-all duration-300"
          />

          {/* Pull-cord side lug */}
          <circle cx="37" cy="44" r="1.8" fill={socketColor} />

          {/* Beaded pull-cord string hanging right alongside the bulb */}
          <line
            x1="48"
            y1="44"
            x2="48"
            y2={44 + stringLen}
            stroke={isOn ? "#7A7067" : "#E5B869"}
            strokeWidth="1.25"
            strokeDasharray="2 2.4"
            strokeLinecap="round"
            style={{
              transition: isDragging ? "none" : "all 220ms cubic-bezier(0.22, 1.4, 0.36, 1)",
            }}
          />
          {/* Short angled connector from socket to cord top */}
          <line
            x1="37"
            y1="44"
            x2="48"
            y2="44"
            stroke={isOn ? "#7A7067" : "#E5B869"}
            strokeWidth="1.1"
          />

          {/* Tactile Brass Acorn Pull Bead at bottom of string */}
          <circle
            cx="48"
            cy={44 + stringLen + 4}
            r="4.5"
            fill={isOn ? "#C9182B" : "#E5B869"}
            stroke={isOn ? "#FBF8F3" : "#18090D"}
            strokeWidth="1"
            style={{
              transition: isDragging ? "none" : "all 220ms cubic-bezier(0.22, 1.4, 0.36, 1)",
            }}
          />
        </svg>

        {/* Accessible Interactive Hit Area (covers bulb + full pull string + bead) */}
        <button
          type="button"
          onClick={handleClickToggle}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          aria-label={
            isOn
              ? "Pull light bulb cord to turn light off (switch to dark mode)"
              : "Pull light bulb cord to turn light on (switch to light mode)"
          }
          title={isOn ? "Pull to switch to Dark Mode" : "Pull to switch to Light Mode"}
          style={{
            touchAction: "none",
            height: `${92 + pullOffset}px`,
          }}
          className={`pointer-events-auto absolute top-8 left-1 w-[58px] rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        />
      </motion.div>
    </div>
  );
}
