import { useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { PortfolioProvider } from "./context/PortfolioContext";
import { Navbar } from "./components/layout/Navbar";
import { RobotScanOverlay } from "./components/layout/RobotScanOverlay";
import { Footer } from "./components/layout/Footer";
import { HeroSection } from "./components/hero/HeroSection";
import { RoboFace, type RoboFaceHandle } from "./components/hero/RoboFace";
import { ProjectsSection } from "./components/projects/ProjectsSection";
import { RoboBugDefence } from "./components/game/RoboBugDefence";
import { CapabilitiesGrid } from "./components/about/CapabilitiesGrid";
import { ExperienceTimeline } from "./components/about/ExperienceTimeline";
import { ContactSection } from "./components/modals/ContactSection";
import { ResumeModal } from "./components/modals/ResumeModal";
import { CoPilotDock } from "./components/copilot/CoPilotDock";

export function App() {
  const curtainRef = useRef<HTMLDivElement | null>(null);
  const homeAnchorRef = useRef<HTMLDivElement | null>(null);
  const workMorphAnchorRef = useRef<HTMLDivElement | null>(null);
  const roboControlRef = useRef<RoboFaceHandle | null>(null);
  const [useCurtain, setUseCurtain] = useState(false);
  const [contactRevealed, setContactRevealed] = useState(false);

  // Enable sticky curtain reveal ONLY when Contact + Footer fits comfortably in viewport
  // and prefers-reduced-motion is not enabled; otherwise use normal scrolling so nothing gets cut off.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const evaluate = () => {
      if (mq.matches || !curtainRef.current) {
        setUseCurtain(false);
        setContactRevealed(true);
        return;
      }
      const curtainHeight = curtainRef.current.scrollHeight;
      const fits = curtainHeight <= window.innerHeight;
      setUseCurtain(fits);
      if (!fits) setContactRevealed(true);
    };

    evaluate();
    const ro = new ResizeObserver(evaluate);
    if (curtainRef.current) ro.observe(curtainRef.current);
    window.addEventListener("resize", evaluate);
    mq.addEventListener("change", evaluate);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", evaluate);
      mq.removeEventListener("change", evaluate);
    };
  }, []);

  // Trigger Contact's decode heading once the curtain actually starts uncovering
  useEffect(() => {
    if (!useCurtain || contactRevealed) return;

    const onScroll = () => {
      if (!curtainRef.current) return;
      const curtainH = curtainRef.current.scrollHeight;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (window.scrollY >= maxScroll - curtainH * 0.72) {
        setContactRevealed(true);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [useCurtain, contactRevealed]);

  return (
    <MotionConfig reducedMotion="user">
      <PortfolioProvider>
        <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <Navbar />

          <main>
            {/* Upper opaque sheet that lifts away to uncover the Contact curtain underneath */}
            <div
              className={`relative z-10 bg-[var(--bg-canvas)] ${
                useCurtain ? "shadow-[0_24px_64px_rgba(0,0,0,0.28)]" : ""
              }`}
            >
              {/* Shared Fixed Canvas: 3D RoboFace on Home morphs into 3D Laptop </> in Work as you scroll */}
              <RoboFace
                anchorRef={homeAnchorRef}
                targetAnchorRef={workMorphAnchorRef}
                controlRef={roboControlRef}
              />
              <HeroSection
                portraitAnchorRef={homeAnchorRef}
                onReplayGather={() => roboControlRef.current?.replayGather()}
              />
              <ProjectsSection morphTargetRef={workMorphAnchorRef} />
              <RoboBugDefence />
              <CapabilitiesGrid />
              <ExperienceTimeline />
            </div>

            {/* Contact + Footer Curtain Layer (sticky underneath on tall viewports, normal flow when taller than screen) */}
            <div
              ref={curtainRef}
              data-curtain={useCurtain ? "active" : "static"}
              className={
                useCurtain
                  ? "sticky bottom-0 z-0 bg-[var(--bg-canvas)]"
                  : "relative z-10 bg-[var(--bg-canvas)]"
              }
            >
              <ContactSection decodeReady={useCurtain ? contactRevealed : true} />
              <Footer />
            </div>
          </main>

          <CoPilotDock />
          <ResumeModal />
          <RobotScanOverlay />
        </div>
      </PortfolioProvider>
    </MotionConfig>
  );
}

export default App;
