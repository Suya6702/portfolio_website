import { useRef } from "react";
import { MotionConfig } from "framer-motion";
import { PortfolioProvider } from "./context/PortfolioContext";
import { Navbar } from "./components/layout/Navbar";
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
  const homeAnchorRef = useRef<HTMLDivElement | null>(null);
  const workMorphAnchorRef = useRef<HTMLDivElement | null>(null);
  const roboControlRef = useRef<RoboFaceHandle | null>(null);

  return (
    <MotionConfig reducedMotion="user">
      <PortfolioProvider>
        <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <Navbar />

          <main className="relative z-10 bg-[var(--bg-canvas)]">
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
            <CapabilitiesGrid />
            <ExperienceTimeline />
            <RoboBugDefence />
            <ContactSection />
            <Footer />
          </main>

          <CoPilotDock />
          <ResumeModal />
        </div>
      </PortfolioProvider>
    </MotionConfig>
  );
}

export default App;
