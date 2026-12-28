import { useEffect, useRef, useState } from "react";
import { FluidParticleEngine } from "../../lib/particleEngine";
import { usePortfolio } from "../../context/PortfolioContext";

export function ParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FluidParticleEngine | null>(null);
  const { theme, particleMode, activeVoiceState, audioLevelRef } = usePortfolio();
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new FluidParticleEngine(canvas, {
      theme,
      mode: particleMode,
      voiceState: activeVoiceState,
      reducedMotion,
      getAudioLevel: () => audioLevelRef.current,
    });
    engineRef.current = engine;
    engine.start();

    const onResize = () => engine.resize();
    window.addEventListener("resize", onResize);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const inside = e.clientY >= rect.top - 80 && e.clientY <= rect.bottom + 80;
      engine.setPointer(e.clientX - rect.left, e.clientY - rect.top, inside);
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, a, input, textarea, select, [role='dialog']")) return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
        engine.setHolding(true, e.clientX - rect.left, e.clientY - rect.top);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      engine.setHolding(false, e.clientX - rect.left, e.clientY - rect.top);
    };

    const onPointerLeave = () => {
      engine.setHolding(false);
      engine.setPointer(-9999, -9999, false);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointerleave", onPointerLeave);
      engine.stop();
      engineRef.current = null;
    };
    // Initialize once; dynamic options are synced below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.updateOptions({
      theme,
      mode: particleMode,
      voiceState: activeVoiceState,
      reducedMotion,
    });
  }, [theme, particleMode, activeVoiceState, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
