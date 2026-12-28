import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { ParticleMode, VoiceState } from "../../shared/types";
import { initializeTheme, toggleTheme as flipTheme, type Theme } from "../lib/theme";
import { VoiceController } from "../lib/voiceController";

interface PortfolioContextValue {
  theme: Theme;
  toggleTheme: () => void;
  particleMode: ParticleMode;
  setParticleMode: (mode: ParticleMode) => void;
  activeVoiceState: VoiceState;
  setActiveVoiceState: (state: VoiceState) => void;
  audioLevelRef: React.MutableRefObject<number>;
  voiceMuted: boolean;
  toggleVoiceMute: () => void;
  voiceTranscript: string;
  setVoiceTranscript: (text: string) => void;
  voiceError: string | null;
  clearVoiceError: () => void;
  startVoiceCapture: (onFinalTranscript?: (text: string) => void) => Promise<void>;
  stopVoiceCapture: () => void;
  speakText: (text: string) => Promise<void>;
  stopSpeaking: () => void;
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  pendingPrompt: string | null;
  consumePendingPrompt: () => void;
  askCopilot: (prompt: string) => void;
  resumeOpen: boolean;
  setResumeOpen: (open: boolean) => void;
  underTheHoodMap: Record<string, boolean>;
  toggleProjectView: (projectId: string, force?: boolean) => void;
  navigateToSection: (sectionId: string) => void;
  scanToSection: (sectionId: string) => void;
  scanState: { active: boolean; runId: number };
  completeRobotScan: () => void;
  highlightGamePulse: boolean;
  triggerGameLaunch: () => void;
  contactPrefill: string;
  setContactPrefill: (summary: string) => void;
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null);

export function PortfolioProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => initializeTheme());
  const [particleMode, setParticleMode] = useState<ParticleMode>("fluid");
  const [activeVoiceState, setActiveVoiceState] = useState<VoiceState>("idle");
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [underTheHoodMap, setUnderTheHoodMap] = useState<Record<string, boolean>>({});
  const [highlightGamePulse, setHighlightGamePulse] = useState(false);
  const [contactPrefill, setContactPrefill] = useState("");
  const [scanState, setScanState] = useState<{ active: boolean; runId: number }>({
    active: false,
    runId: 0,
  });
  const isScanningRef = useRef(false);
  const scanSafetyTimerRef = useRef<number | null>(null);

  const audioLevelRef = useRef<number>(0);
  const voiceRef = useRef<VoiceController | null>(null);

  if (!voiceRef.current) {
    voiceRef.current = new VoiceController();
  }

  const handleToggleTheme = useCallback(() => {
    const next = flipTheme();
    setTheme(next);
  }, []);

  const toggleVoiceMute = useCallback(() => {
    setVoiceMuted((prev) => {
      const next = !prev;
      voiceRef.current?.setMuted(next);
      if (next) {
        audioLevelRef.current = 0;
        setActiveVoiceState((curr) => (curr === "speaking" ? "idle" : curr));
      }
      return next;
    });
  }, []);

  const askCopilot = useCallback((prompt: string) => {
    setCopilotOpen(true);
    setPendingPrompt(prompt);
  }, []);

  const consumePendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  const stopSpeaking = useCallback(() => {
    voiceRef.current?.stopSpeaking();
    audioLevelRef.current = 0;
    setActiveVoiceState((curr) => (curr === "speaking" ? "idle" : curr));
  }, []);

  const stopVoiceCapture = useCallback(() => {
    voiceRef.current?.stopListening();
    audioLevelRef.current = 0;
    setActiveVoiceState((curr) => (curr === "listening" ? "idle" : curr));
  }, []);

  const startVoiceCapture = useCallback(
    async (onFinalTranscript?: (text: string) => void) => {
      const controller = voiceRef.current;
      if (!controller) return;
      setVoiceError(null);
      setVoiceTranscript("");
      setActiveVoiceState("listening");

      try {
        await controller.startListening({
          onInterim: (text) => setVoiceTranscript(text),
          onFinal: (text) => {
            setVoiceTranscript(text);
            if (onFinalTranscript) {
              onFinalTranscript(text);
            } else {
              askCopilot(text);
            }
          },
          onError: (err) => setVoiceError(err),
          onAudioLevel: (lvl) => {
            audioLevelRef.current = lvl;
          },
          onEnd: () => {
            audioLevelRef.current = 0;
            setActiveVoiceState((curr) => (curr === "listening" ? "idle" : curr));
          },
        });
      } catch {
        setVoiceError("Could not access microphone. Please check permissions or type in the Co-Pilot.");
        setActiveVoiceState("idle");
      }
    },
    [askCopilot]
  );

  const speakText = useCallback(
    async (text: string) => {
      const controller = voiceRef.current;
      if (!controller || voiceMuted) return;
      await controller.speak(text, {
        onStart: () => setActiveVoiceState("speaking"),
        onAudioLevel: (lvl) => {
          audioLevelRef.current = lvl;
        },
        onEnd: () => {
          audioLevelRef.current = 0;
          setActiveVoiceState("idle");
        },
      });
    },
    [voiceMuted]
  );

  const toggleProjectView = useCallback((projectId: string, force?: boolean) => {
    setUnderTheHoodMap((prev) => ({
      ...prev,
      [projectId]: force !== undefined ? force : !prev[projectId],
    }));
  }, []);

  const jumpToSectionImmediate = useCallback((sectionId: string) => {
    const clean = sectionId.replace(/^#/, "");
    const targetId = clean === "projects" ? "work" : clean;

    if (targetId === "contact") {
      const curtain = document.querySelector("[data-curtain='active']");
      if (curtain) {
        window.scrollTo({
          top: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
          behavior: "auto",
        });
        return;
      }
    }

    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "auto", block: "start" });
    }
  }, []);

  const completeRobotScan = useCallback(() => {
    if (scanSafetyTimerRef.current !== null) {
      window.clearTimeout(scanSafetyTimerRef.current);
      scanSafetyTimerRef.current = null;
    }
    isScanningRef.current = false;
    setScanState((prev) => (prev.active ? { ...prev, active: false } : prev));
  }, []);

  const scanToSection = useCallback(
    (sectionId: string) => {
      const clean = sectionId.replace(/^#/, "");
      if (clean === "resume") {
        setResumeOpen(true);
        return;
      }

      // Ignore extra clicks while the scan transition is already playing
      if (isScanningRef.current) return;

      const targetId = clean === "projects" ? "work" : clean;
      const hash = `#${targetId}`;

      // Keep URL hash & browser Back/Forward history accurate
      if (window.location.hash !== hash) {
        window.history.pushState(null, "", hash);
      }

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        jumpToSectionImmediate(targetId);
        return;
      }

      isScanningRef.current = true;
      setScanState((prev) => ({ active: true, runId: prev.runId + 1 }));

      // Jump instantly behind the solid opaque curtain right on the next frame
      window.requestAnimationFrame(() => {
        jumpToSectionImmediate(targetId);
      });

      // Safety unlock in case the animation event is interrupted (always < 0.6s)
      if (scanSafetyTimerRef.current !== null) {
        window.clearTimeout(scanSafetyTimerRef.current);
      }
      scanSafetyTimerRef.current = window.setTimeout(() => {
        completeRobotScan();
      }, 590);
    },
    [completeRobotScan, jumpToSectionImmediate]
  );

  // Clean up safety timer on unmount
  useEffect(() => {
    return () => {
      if (scanSafetyTimerRef.current !== null) {
        window.clearTimeout(scanSafetyTimerRef.current);
      }
    };
  }, []);

  const navigateToSection = useCallback((sectionId: string) => {
    const clean = sectionId.replace(/^#/, "");
    if (clean === "resume") {
      setResumeOpen(true);
      return;
    }
    const targetId = clean === "projects" ? "work" : clean;
    if (targetId === "contact") {
      const curtain = document.querySelector("[data-curtain='active']");
      if (curtain) {
        window.scrollTo({
          top: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
          behavior: "smooth",
        });
        return;
      }
    }
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const triggerGameLaunch = useCallback(() => {
    const el = document.getElementById("play");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setHighlightGamePulse(true);
    window.setTimeout(() => setHighlightGamePulse(false), 1800);
  }, []);

  // Global keyboard shortcuts: Cmd+K / Ctrl+K toggles Co-Pilot, Escape closes overlays
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCopilotOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setResumeOpen(false);
        setCopilotOpen(false);
        stopSpeaking();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stopSpeaking]);

  // Ambient subtle particle mode when scrolled past the hero
  useEffect(() => {
    const onScroll = () => {
      if (activeVoiceState !== "idle") return;
      const pastHero = window.scrollY > window.innerHeight * 0.65;
      setParticleMode((prev) => {
        if (prev === "neural") return prev;
        return pastHero ? "ambient" : "fluid";
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeVoiceState]);

  const value = useMemo<PortfolioContextValue>(
    () => ({
      theme,
      toggleTheme: handleToggleTheme,
      particleMode,
      setParticleMode,
      activeVoiceState,
      setActiveVoiceState,
      audioLevelRef,
      voiceMuted,
      toggleVoiceMute,
      voiceTranscript,
      setVoiceTranscript,
      voiceError,
      clearVoiceError: () => setVoiceError(null),
      startVoiceCapture,
      stopVoiceCapture,
      speakText,
      stopSpeaking,
      copilotOpen,
      setCopilotOpen,
      pendingPrompt,
      consumePendingPrompt,
      askCopilot,
      resumeOpen,
      setResumeOpen,
      underTheHoodMap,
      toggleProjectView,
      navigateToSection,
      scanToSection,
      scanState,
      completeRobotScan,
      highlightGamePulse,
      triggerGameLaunch,
      contactPrefill,
      setContactPrefill,
    }),
    [
      theme,
      handleToggleTheme,
      particleMode,
      activeVoiceState,
      voiceMuted,
      toggleVoiceMute,
      voiceTranscript,
      voiceError,
      startVoiceCapture,
      stopVoiceCapture,
      speakText,
      stopSpeaking,
      copilotOpen,
      pendingPrompt,
      consumePendingPrompt,
      askCopilot,
      resumeOpen,
      underTheHoodMap,
      toggleProjectView,
      navigateToSection,
      scanToSection,
      scanState,
      completeRobotScan,
      highlightGamePulse,
      triggerGameLaunch,
      contactPrefill,
    ]
  );

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio(): PortfolioContextValue {
  const ctx = useContext(PortfolioContext);
  if (!ctx) {
    throw new Error("usePortfolio must be used within PortfolioProvider");
  }
  return ctx;
}
