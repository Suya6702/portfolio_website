import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { experienceTimeline } from "../../data/capabilities";

interface NodeGeometry {
  y: number;
  threshold: number; // 0..1 normalized progress along the vertical trace
}

export function ExperienceTimeline() {
  const listRef = useRef<HTMLOListElement | null>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const [dims, setDims] = useState<{ height: number; nodes: NodeGeometry[] }>({
    height: 600,
    nodes: experienceTimeline.map((_, i) => ({
      y: 44 + i * 210,
      threshold: (i + 0.15) / experienceTimeline.length,
    })),
  });

  const [activeProgress, setActiveProgress] = useState<number>(reducedMotion ? 1 : 0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      if (e.matches) setActiveProgress(1);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Measure actual rendered heights of each experience item so PCB bends align to the exact pixel
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const measure = () => {
      const listRect = list.getBoundingClientRect();
      const totalH = Math.max(240, Math.round(listRect.height));
      const nextNodes: NodeGeometry[] = itemRefs.current.map((el, i) => {
        if (!el) {
          return {
            y: 40 + i * 180,
            threshold: i / Math.max(1, experienceTimeline.length),
          };
        }
        const rect = el.getBoundingClientRect();
        const markerY = Math.round(rect.top - listRect.top + 32);
        return {
          y: markerY,
          threshold: Math.min(0.96, Math.max(0.02, markerY / totalH)),
        };
      });
      setDims({ height: totalH, nodes: nextNodes });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ["start 76%", "end 68%"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (!reducedMotion) {
      setActiveProgress(latest);
    }
  });

  // Build crisp 45°/90° PCB circuit trace path linking every experience node
  const circuitPath = useMemo(() => {
    const { height, nodes } = dims;
    const xMain = 14;
    const xDetour = 24;
    if (nodes.length === 0) return `M ${xMain} 0 L ${xMain} ${height}`;

    let d = `M ${xMain} 0`;
    nodes.forEach((node, i) => {
      const prevY = i === 0 ? 0 : nodes[i - 1].y;
      const midY = (prevY + node.y) * 0.5;
      // Add a crisp diagonal PCB jog between nodes so the trace reads unmistakably as a circuit path
      if (node.y - prevY > 70) {
        const jogIn = Math.max(prevY + 18, midY - 22);
        const jogOut = Math.min(node.y - 18, midY + 22);
        d += ` L ${xMain} ${jogIn - 10} L ${xDetour} ${jogIn} L ${xDetour} ${jogOut} L ${xMain} ${jogOut + 10}`;
      }
      d += ` L ${xMain} ${node.y}`;
    });
    d += ` L ${xMain} ${height}`;
    return d;
  }, [dims]);

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 sm:pb-28">
      <div className="border-t border-[var(--border-subtle)] pt-16">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="type-micro text-[var(--accent-primary)]">Track Record</p>
            <h3 className="type-h2 mt-2 text-[var(--text-primary)]">
              Experience &amp; <span className="italic">Education</span>
            </h3>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Scannable career timeline synced with the Co-Pilot RAG index.
          </p>
        </div>

        <div className="relative">
          {/* Scroll-linked PCB Circuit SVG Trace */}
          <svg
            aria-hidden="true"
            width="44"
            height={dims.height}
            viewBox={`0 0 44 ${dims.height}`}
            className="pointer-events-none absolute left-0 top-0 h-full w-[44px] overflow-visible"
          >
            {/* Base inactive copper track */}
            <path
              d={circuitPath}
              fill="none"
              stroke="var(--border-subtle)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Animated energized accent trace (draws forward & reverses smoothly on scroll) */}
            {reducedMotion ? (
              <path
                d={circuitPath}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <motion.path
                d={circuitPath}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ pathLength: scrollYProgress }}
              />
            )}

            {/* Solder-pad nodes & horizontal branch stubs into each card */}
            {dims.nodes.map((node, idx) => {
              const lit = reducedMotion || activeProgress >= node.threshold;
              return (
                <g key={idx}>
                  {/* Branch stub from circuit line into card edge */}
                  <line
                    x1="14"
                    y1={node.y}
                    x2="44"
                    y2={node.y}
                    stroke={lit ? "var(--accent-primary)" : "var(--border-subtle)"}
                    strokeWidth={lit ? "2" : "1.5"}
                    style={{ transition: "stroke 240ms ease, stroke-width 240ms ease" }}
                  />

                  {/* Outer ambient halo ring when energized */}
                  <circle
                    cx="14"
                    cy={node.y}
                    r={lit ? 11 : 7}
                    fill="var(--accent-primary)"
                    opacity={lit ? 0.2 : 0}
                    style={{ transition: "opacity 260ms ease, r 260ms ease" }}
                  />

                  {/* PCB pad ring */}
                  <circle
                    cx="14"
                    cy={node.y}
                    r="6"
                    fill="var(--bg-canvas)"
                    stroke={lit ? "var(--accent-primary)" : "var(--border-hover)"}
                    strokeWidth="2"
                    style={{ transition: "stroke 240ms ease" }}
                  />

                  {/* Inner LED core */}
                  <circle
                    cx="14"
                    cy={node.y}
                    r={lit ? 3 : 1.5}
                    fill={lit ? "var(--accent-primary)" : "var(--text-muted)"}
                    style={{ transition: "fill 240ms ease, r 240ms ease" }}
                  />
                </g>
              );
            })}
          </svg>

          <ol ref={listRef} className="relative space-y-6 pl-11 sm:pl-12">
            {experienceTimeline.map((entry, idx) => {
              const node = dims.nodes[idx];
              const lit = reducedMotion || (node ? activeProgress >= node.threshold : false);

              return (
                <motion.li
                  key={entry.role}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  initial={reducedMotion ? false : { opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.06 }}
                  className="relative"
                >
                  <div
                    className={`rounded-[16px] border bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)] transition-colors duration-300 ${
                      lit
                        ? "border-[var(--border-hover)]"
                        : "border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] transition-colors duration-300 ${
                            lit
                              ? "border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--surface-tinted)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {entry.type}
                        </span>
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          {entry.period}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-[var(--text-secondary)]">
                        {entry.organization}
                      </span>
                    </div>

                    <h4 className="type-h3 mt-3 text-[var(--text-primary)]">{entry.role}</h4>
                    <p className="mt-2 text-[0.92rem] leading-relaxed text-[var(--text-secondary)]">
                      {entry.summary}
                    </p>

                    <ul className="mt-4 space-y-1.5 text-[0.86rem] text-[var(--text-secondary)]">
                      {entry.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2.5">
                          <span
                            className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300 ${
                              lit ? "bg-[var(--accent-primary)]" : "bg-[var(--text-muted)]/60"
                            }`}
                          />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
