import { motion } from "framer-motion";
import { usePortfolio } from "../../context/PortfolioContext";

const SCAN_DURATION_SEC = 0.52; // Strictly under 0.6s

/**
 * "Robot Scan" Page Transition Overlay
 * - Sweeps a glowing horizontal accent line from top -> bottom across the viewport.
 * - Below the line sits a solid layer in var(--bg-canvas) hiding the destination until revealed.
 * - Just behind (above) the line trails a faint scan grid & accent glow band.
 * - Unmounts completely when inactive and keeps pointer-events-none so clicks are never blocked.
 */
export function RobotScanOverlay() {
  const { scanState, completeRobotScan } = usePortfolio();

  if (!scanState.active) return null;

  return (
    <div
      key={scanState.runId}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-[100] overflow-hidden"
    >
      {/* Sweeping container traveling from top (0vh) straight past bottom (100vh) */}
      <motion.div
        initial={{ y: "0vh" }}
        animate={{ y: "100vh" }}
        transition={{
          duration: SCAN_DURATION_SEC,
          ease: [0.22, 0.85, 0.36, 1],
        }}
        onAnimationComplete={completeRobotScan}
        className="absolute inset-x-0 top-0 will-change-transform"
      >
        {/* Faint trailing scan grid + soft vertical accent glow JUST BEHIND (above) the line */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
          style={{
            background:
              "linear-gradient(to top, color-mix(in srgb, var(--accent-primary) 24%, transparent) 0%, color-mix(in srgb, var(--accent-primary) 8%, transparent) 48%, transparent 100%)",
          }}
        >
          <div
            className="h-full w-full opacity-45"
            style={{
              backgroundImage:
                "linear-gradient(to right, color-mix(in srgb, var(--accent-primary) 30%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--accent-primary) 28%, transparent) 1px, transparent 1px)",
              backgroundSize: "32px 14px",
              maskImage: "linear-gradient(to top, black 0%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to top, black 0%, transparent 100%)",
            }}
          />
        </div>

        {/* Thin glowing horizontal optical scan line */}
        <div
          className="relative h-[2px] w-full"
          style={{
            backgroundColor: "var(--accent-primary)",
            boxShadow:
              "0 0 14px var(--accent-primary), 0 0 28px color-mix(in srgb, var(--accent-primary) 65%, transparent), 0 1px 0 color-mix(in srgb, var(--text-primary) 70%, transparent)",
          }}
        />

        {/* Solid background curtain BELOW the line hiding the jumped section until swept past */}
        <div className="h-[115vh] w-full bg-[var(--bg-canvas)]" />
      </motion.div>
    </div>
  );
}
