import { useCallback, useState, type RefObject } from "react";
import { motion } from "framer-motion";
import { ArrowDownRight, FileText, Github, Linkedin } from "lucide-react";
import { siteConfig } from "../../data/siteConfig";
import { usePortfolio } from "../../context/PortfolioContext";
import { ScrambleText } from "./ScrambleText";

interface HeroSectionProps {
  portraitAnchorRef?: RefObject<HTMLDivElement | null>;
  onReplayGather?: () => void;
}

export function HeroSection({ portraitAnchorRef, onReplayGather }: HeroSectionProps) {
  const { navigateToSection, setResumeOpen, theme } = usePortfolio();
  const [nameDone, setNameDone] = useState(false);

  const handleNameComplete = useCallback(() => {
    setNameDone(true);
  }, []);

  return (
    <section
      id="home"
      className="relative flex min-h-screen flex-col justify-between overflow-hidden architectural-grid pt-24 pb-10 sm:pt-28 sm:pb-12"
      style={{ backgroundImage: "var(--ambient-glow)" }}
    >
      {/* Subtle architectural vignette so edges blend cleanly in both themes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-28 bg-gradient-to-t from-[var(--bg-canvas)] to-transparent"
      />

      {/* Main Split Layout: Desktop text left / portrait right, Mobile text top / portrait below */}
      <div className="relative z-10 mx-auto my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-8">
        {/* Text Column */}
        <div className="flex flex-col items-start text-left lg:col-span-6">
          {/* Hero H1 — Religath display font reserved exclusively for Suyash Ghunake */}
          <h1 className="type-hero font-name text-[var(--text-primary)]">
            <ScrambleText text="Suyash " durationMs={620} />
            <span className="text-[var(--accent-primary)]">
              <ScrambleText
                text="Ghunake"
                delayMs={260}
                durationMs={680}
                onComplete={handleNameComplete}
              />
            </span>
          </h1>

          {/* Supporting Subheadline — uses siteConfig.headline */}
          <p className="type-lead mt-6 min-h-[4.5rem] max-w-xl text-[var(--text-secondary)]">
            <ScrambleText
              text={siteConfig.headline}
              start={nameDone}
              durationMs={1100}
            />
          </p>

          {/* Primary Actions */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2, ease: "easeOut" }}
            className="mt-8 flex flex-wrap items-center justify-start gap-3.5"
          >
            <button
              type="button"
              onClick={() => navigateToSection("work")}
              className="btn-primary"
            >
              Explore Work
              <ArrowDownRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className="btn-outline"
            >
              <FileText className="h-4 w-4 text-[var(--accent-primary)]" />
              Resume
            </button>
          </motion.div>
        </div>

        {/* RoboFace Anchor Column — positions the shared morph canvas & click-to-replay */}
        <div className="flex items-center justify-center lg:col-span-6 lg:justify-end">
          <div
            ref={portraitAnchorRef}
            onClick={onReplayGather}
            title="Click to replay particle gather · Scroll down to morph"
            className="relative mx-auto aspect-[4/5] w-full max-w-[330px] cursor-pointer sm:max-w-[390px] lg:max-w-[440px]"
          >
            {/* Subtle architectural halo behind the robot */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 rounded-full opacity-75 blur-3xl transition-colors duration-300"
              style={{
                background:
                  theme === "dark"
                    ? "radial-gradient(circle, rgba(229,184,105,0.14) 0%, rgba(201,24,43,0.08) 52%, transparent 75%)"
                    : "radial-gradient(circle, rgba(176,131,54,0.12) 0%, rgba(201,24,43,0.05) 52%, transparent 75%)",
              }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Direct Links Strip */}
      <div className="relative z-10 mx-auto mt-10 flex w-full max-w-6xl items-center justify-end px-5 sm:px-8">
        <div className="flex items-center gap-5 text-[0.72rem] font-mono uppercase tracking-[0.12em] text-[var(--text-secondary)]">
          {siteConfig.social.github && (
            <a
              href={siteConfig.social.github}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent-primary)]"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
          )}

          {siteConfig.social.linkedin && (
            <a
              href={siteConfig.social.linkedin}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent-primary)]"
            >
              <Linkedin className="h-3.5 w-3.5" />
              LinkedIn
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
