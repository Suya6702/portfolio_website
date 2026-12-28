import { useEffect, useRef, useState, type RefObject } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import { projects, type ProjectItem } from "../../data/projects";
import { ScrambleText } from "../hero/ScrambleText";
import { ProjectCard } from "./ProjectCard";

interface ProjectsSectionProps {
  morphTargetRef?: RefObject<HTMLDivElement | null>;
}

interface StackedCardPageProps {
  project: ProjectItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
  isTop: boolean;
  onMeasureRef: (el: HTMLDivElement | null) => void;
}

/**
 * Single full-screen stacked project page inside the sticky Work track.
 * - Slides up over the previous project as scroll progress enters its transition window.
 * - Gently scales down and fades back when the next project slides over it.
 * - Reverses smoothly when scrolling up.
 */

function StackedCardPage({
  project,
  index,
  total,
  progress,
  isTop,
  onMeasureRef,
}: StackedCardPageProps) {
  const transitions = Math.max(1, total - 1);
  const seg = 1 / transitions;

  // Slide-in window (card 0 starts parked at y = 0%)
  const enterStart = Math.max(0, (index - 1) * seg);
  const enterEnd = index === 0 ? 0.001 : index * seg;

  // Push-back window (last card stays full-scale & crisp until unpin)
  const exitStart = index * seg;
  const exitEnd = Math.min(1, (index + 1) * seg);

  const y = useTransform(
    progress,
    index === 0 ? [0, 1] : [0, enterStart, enterEnd, 1],
    index === 0 ? ["0%", "0%"] : ["112%", "112%", "0%", "0%"]
  );

  const scale = useTransform(
    progress,
    index === total - 1 ? [0, 1] : [0, exitStart, exitEnd, 1],
    index === total - 1 ? [1, 1] : [1, 1, 0.92, 0.89]
  );

  const opacity = useTransform(
    progress,
    index === total - 1 ? [0, 1] : [0, exitStart, exitEnd, 1],
    index === total - 1 ? [1, 1] : [1, 1, 0.32, 0]
  );

  return (
    <motion.div
      style={{
        y,
        scale,
        opacity,
        zIndex: index + 1,
        transformOrigin: "center top",
      }}
      className={`col-start-1 row-start-1 w-full will-change-transform ${isTop ? "pointer-events-auto" : "pointer-events-none"
        }`}
    >
      <div ref={onMeasureRef} className="w-full">
        <ProjectCard project={project} />
      </div>
    </motion.div>
  );
}

/**
 * Sticky scroll-pinned desktop stage for the 3 flagship project pages.
 */
function StickyProjectsDeck({
  onCardHeightOverflow,
}: {
  onCardHeightOverflow: (overflows: boolean) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const transitions = Math.max(1, projects.length - 1);
    const nextIdx = Math.min(
      projects.length - 1,
      Math.max(0, Math.round(latest * transitions))
    );
    setActiveIndex(nextIdx);
  });

  // Watch actual card heights (including when flipped Under the Hood)
  // so if any card becomes taller than the screen, we fall back cleanly to normal scrolling.
  useEffect(() => {
    const check = () => {
      const available = window.innerHeight - 140; // Reserve space for navbar + page indicator bar
      let maxH = 0;
      for (const el of cardRefs.current) {
        if (el) maxH = Math.max(maxH, el.scrollHeight);
      }
      onCardHeightOverflow(maxH > available);
    };

    check();
    const ro = new ResizeObserver(check);
    for (const el of cardRefs.current) {
      if (el) ro.observe(el);
    }
    window.addEventListener("resize", check);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", check);
    };
  }, [onCardHeightOverflow]);

  const jumpToProject = (idx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
    const target = trackTop + scrollable * (idx / Math.max(1, projects.length - 1));
    window.scrollTo({ top: target, behavior: "smooth" });
  };

  const activeProject = projects[activeIndex] ?? projects[0];

  return (
    <div
      ref={trackRef}
      style={{ height: `${projects.length * 100}vh` }}
      className="relative mt-10"
    >
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden pt-16 pb-6">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">

          {/* Minimal Page Progress Bar & Clickable Jump Dots */}

          <div className="mb-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 font-mono text-[0.7rem] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              <span className="text-[var(--accent-primary)]">{activeProject.index}</span>
              <span>/</span>
              <span>{String(projects.length).padStart(2, "0")}</span>
              <span className="hidden sm:inline text-[var(--text-secondary)]">
                · {activeProject.title}
              </span>
            </div>

            <div className="flex items-center gap-2" role="tablist" aria-label="Jump to project">
              {projects.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={activeIndex === idx}
                  aria-label={`View project ${p.index}: ${p.title}`}
                  onClick={() => jumpToProject(idx)}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${activeIndex === idx
                      ? "w-7 bg-[var(--accent-primary)]"
                      : "w-2 bg-[var(--border-hover)] hover:bg-[var(--accent-primary)]/60"
                    }`}
                />
              ))}
            </div>
          </div>

          {/* Stacked Full-Screen Card Stage */}

          <div className="grid w-full">
            {projects.map((project, index) => (
              <StackedCardPage
                key={project.id}
                project={project}
                index={index}
                total={projects.length}
                progress={scrollYProgress}
                isTop={activeIndex === index}
                onMeasureRef={(el) => {
                  cardRefs.current[index] = el;
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProjectsSection({ morphTargetRef }: ProjectsSectionProps) {
  const listCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [canUseSticky, setCanUseSticky] = useState(false);

  // Use sticky full-screen pages ONLY on desktop (lg+), without prefers-reduced-motion,
  // and only when every project card fits cleanly inside the viewport height.
  useEffect(() => {
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const evaluate = () => {
      if (mqMotion.matches || window.innerWidth < 1024) {
        setCanUseSticky(false);
        return;
      }
      const available = window.innerHeight - 140;
      let maxH = 0;
      for (const el of listCardRefs.current) {
        if (el) maxH = Math.max(maxH, el.scrollHeight);
      }
      // If currently in normal list mode and measured cards fit cleanly, enable sticky deck
      if (maxH > 0) {
        setCanUseSticky(maxH <= available);
      } else {
        setCanUseSticky(available >= 520);
      }
    };

    evaluate();
    const ro = new ResizeObserver(evaluate);
    for (const el of listCardRefs.current) {
      if (el) ro.observe(el);
    }
    window.addEventListener("resize", evaluate);
    mqMotion.addEventListener("change", evaluate);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", evaluate);
      mqMotion.removeEventListener("change", evaluate);
    };
  }, [canUseSticky]);

  return (
    <section id="work" className="relative scroll-mt-20 pt-24 pb-16 sm:pt-28 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="type-micro text-[var(--accent-primary)]">
              01 · Selected AI Projects
            </p>
            <h2 className="type-h2 mt-3 text-[var(--text-primary)]">
              <ScrambleText text="Two-layer " triggerOnView durationMs={580} />
              <span className="italic">
                <ScrambleText text="flagship" triggerOnView delayMs={180} durationMs={640} />
              </span>
              <ScrambleText text=" AI systems" triggerOnView delayMs={320} durationMs={620} />
            </h2>
            <p className="mt-4 text-[0.95rem] leading-relaxed text-[var(--text-secondary)]">
              Every card defaults to calm product outcomes. Flip any build{" "}
              <span className="font-mono text-[0.82rem] text-[var(--accent-primary)]">
                Under the Hood
              </span>{" "}
              to inspect its 4-block architecture, bottleneck, and trade-off with zero layout shift.
            </p>
          </div>

          {/* Landing slot for the morphed 3D Laptop + </> particle sculpture */}
          <div
            ref={morphTargetRef}
            aria-hidden="true"
            className="mx-auto h-[155px] w-[220px] shrink-0 sm:h-[185px] sm:w-[260px] md:mx-0"
          />
        </div>
      </div>

      {/* Desktop Sticky Scroll-Page Transition Deck (auto-falls back to normal list if too tall / mobile / reduced motion) */}
      {canUseSticky ? (
        <StickyProjectsDeck
          onCardHeightOverflow={(overflows) => {
            if (overflows) setCanUseSticky(false);
          }}
        />
      ) : (
        <div className="mx-auto mt-12 max-w-6xl space-y-7 px-5 sm:px-8">
          {projects.map((project, index) => (
            <motion.div
              key={project.id}
              ref={(el) => {
                listCardRefs.current[index] = el;
              }}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.55, delay: index * 0.06, ease: "easeOut" }}
            >
              <ProjectCard project={project} />
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
