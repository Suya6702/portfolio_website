import type { ParticleMode, VoiceState } from "../../shared/types";
import type { Theme } from "./theme";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  baseY: number;
  size: number;
  seed: number;
  tone: number; // 0..1 determines primary vs secondary color
  angle: number;
  orbitRadius: number;
  orbitSpeed: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
}

export interface ParticleEngineOptions {
  theme: Theme;
  mode: ParticleMode;
  voiceState: VoiceState;
  reducedMotion: boolean;
  getAudioLevel?: () => number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class FluidParticleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private rafId: number | null = null;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private time = 0;

  private options: ParticleEngineOptions;

  private pointer = {
    x: -9999,
    y: -9999,
    active: false,
    holding: false,
    holdTime: 0,
  };

  constructor(canvas: HTMLCanvasElement, options: ParticleEngineOptions) {
    this.canvas = canvas;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) {
      throw new Error("Could not acquire 2D canvas context");
    }
    this.ctx = context;
    this.options = options;
    this.resize();
  }

  public updateOptions(partial: Partial<ParticleEngineOptions>): void {
    const prevReduced = this.options.reducedMotion;
    this.options = { ...this.options, ...partial };
    if (prevReduced !== this.options.reducedMotion) {
      if (this.options.reducedMotion) {
        this.renderStaticFrame();
      } else if (!this.rafId) {
        this.start();
      }
    } else if (this.options.reducedMotion) {
      this.renderStaticFrame();
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(rect.width, 320);
    this.height = Math.max(rect.height, 360);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.seedParticles();
    if (this.options.reducedMotion) {
      this.renderStaticFrame();
    }
  }

  private seedParticles(): void {
    const isMobile = this.width < 768;
    const targetCount = this.options.reducedMotion
      ? isMobile
        ? 140
        : 240
      : isMobile
        ? 480
        : this.width > 1280
          ? 1650
          : 1200;

    const minDim = Math.min(this.width, this.height);
    const next: Particle[] = [];

    for (let i = 0; i < targetCount; i++) {
      const x = Math.random() * this.width;
      const y = Math.random() * this.height;
      const ringBias = Math.pow(Math.random(), 0.72);
      next.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        baseX: x,
        baseY: y,
        size: isMobile ? 1.0 + Math.random() * 1.5 : 1.05 + Math.random() * 1.85,
        seed: Math.random() * Math.PI * 2,
        tone: Math.random(),
        angle: Math.random() * Math.PI * 2,
        orbitRadius: minDim * (0.1 + ringBias * 0.28),
        orbitSpeed: (0.25 + Math.random() * 0.65) * (Math.random() > 0.5 ? 1 : -1),
      });
    }

    this.particles = next;
  }

  public setPointer(x: number, y: number, active: boolean): void {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
  }

  public setHolding(holding: boolean, x?: number, y?: number): void {
    if (holding) {
      this.pointer.holding = true;
      this.pointer.holdTime = 0;
      if (x !== undefined && y !== undefined) {
        this.pointer.x = x;
        this.pointer.y = y;
        this.pointer.active = true;
      }
    } else if (this.pointer.holding) {
      this.pointer.holding = false;
      const releaseX = x ?? this.pointer.x;
      const releaseY = y ?? this.pointer.y;
      if (releaseX > -1000 && releaseY > -1000) {
        this.triggerShockwave(releaseX, releaseY);
      }
    }
  }

  public triggerShockwave(x: number, y: number): void {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: Math.min(this.width, this.height) * 0.58,
      life: 1,
    });

    for (const p of this.particles) {
      const dx = p.x - x;
      const dy = p.y - y;
      const dist = Math.hypot(dx, dy) + 1;
      if (dist < 320) {
        const force = (1 - dist / 320) * 14.5;
        p.vx += (dx / dist) * force;
        p.vy += (dy / dist) * force;
      }
    }
  }

  public start(): void {
    if (this.options.reducedMotion) {
      this.renderStaticFrame();
      return;
    }
    if (this.rafId !== null) return;
    const loop = () => {
      this.step();
      this.draw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderStaticFrame(): void {
    this.draw(true);
  }

  private step(): void {
    const { mode, voiceState } = this.options;
    const audioLevel = Math.min(1, Math.max(0, this.options.getAudioLevel?.() ?? 0));
    const speedScale = mode === "ambient" ? 0.35 : voiceState === "thinking" ? 1.65 : 1.0;
    this.time += 0.0085 * speedScale;

    if (this.pointer.holding) {
      this.pointer.holdTime = Math.min(this.pointer.holdTime + 0.016, 2.0);
    }

    const cx = this.width * 0.52;
    const cy = this.height * 0.46;
    const minDim = Math.min(this.width, this.height);

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += 11;
      sw.life = Math.max(0, 1 - sw.radius / sw.maxRadius);
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];

      // Subtle curl-like organic flow field
      const nx = p.x * 0.0028;
      const ny = p.y * 0.0028;
      const curl =
        Math.sin(nx * 2.1 + this.time + p.seed * 0.15) *
        Math.cos(ny * 2.1 - this.time * 0.9);
      const angle = curl * Math.PI * 2;

      if (voiceState === "listening") {
        // Contract into an audio-reactive pulsing sphere
        p.angle += p.orbitSpeed * 0.014;
        const pulse = 1 + audioLevel * 0.48 + Math.sin(this.time * 4 + p.seed) * 0.07;
        const targetR = Math.min(minDim * 0.22, p.orbitRadius * 0.72) * pulse;
        const tx = cx + Math.cos(p.angle) * targetR;
        const ty = cy + Math.sin(p.angle) * targetR;
        p.vx += (tx - p.x) * 0.022;
        p.vy += (ty - p.y) * 0.022;
      } else if (voiceState === "thinking") {
        // Tight high-energy swirling orbital cluster
        p.angle += p.orbitSpeed * 0.036;
        const targetR = minDim * 0.14 + Math.sin(this.time * 6 + p.seed) * minDim * 0.045;
        const tx = cx + Math.cos(p.angle) * targetR;
        const ty = cy + Math.sin(p.angle) * targetR * 0.85;
        p.vx += (tx - p.x) * 0.035;
        p.vy += (ty - p.y) * 0.035;
      } else if (voiceState === "speaking") {
        // Harmonic expanding waves synced with TTS amplitude
        p.angle += p.orbitSpeed * 0.011;
        const wave = Math.sin(p.angle * 3 - this.time * 5.2) * (12 + audioLevel * 32);
        const baseR = p.orbitRadius * 0.92 + wave;
        const tx = cx + Math.cos(p.angle) * baseR;
        const ty = cy + Math.sin(p.angle) * baseR;
        p.vx += (tx - p.x) * 0.016;
        p.vy += (ty - p.y) * 0.016;
      } else if (mode === "neural") {
        // Connected constellation drift around gentle orbital anchor
        p.angle += p.orbitSpeed * 0.004;
        const tx =
          cx + Math.cos(p.angle) * (p.orbitRadius * 1.38) + Math.sin(this.time + p.seed) * 18;
        const ty =
          cy + Math.sin(p.angle) * (p.orbitRadius * 0.95) + Math.cos(this.time + p.seed) * 14;
        p.vx += (tx - p.x) * 0.0065;
        p.vy += (ty - p.y) * 0.0065;
      } else {
        // Calm silk fluid drift
        p.vx += Math.cos(angle) * 0.032 * speedScale;
        p.vy += Math.sin(angle) * 0.032 * speedScale;
        // Soft centering pull toward original silk ribbon density
        p.vx += (p.baseX - p.x) * 0.00045;
        p.vy += (p.baseY - p.y) * 0.00045;
      }

      // Tactile cursor repulsion / click-and-hold gravity well
      if (this.pointer.active) {
        const dx = this.pointer.x - p.x;
        const dy = this.pointer.y - p.y;
        const dist = Math.hypot(dx, dy) + 0.001;

        if (this.pointer.holding) {
          const wellRadius = 320;
          if (dist < wellRadius) {
            const pull = (1 - dist / wellRadius) * (0.48 + this.pointer.holdTime * 0.3);
            // Pull inward + swirl tangentially into an orbital vortex
            const nxDir = dx / dist;
            const nyDir = dy / dist;
            p.vx += nxDir * pull - nyDir * pull * 0.68;
            p.vy += nyDir * pull + nxDir * pull * 0.68;
          }
        } else {
          const repulseRadius = 155;
          if (dist < repulseRadius) {
            const push = (1 - dist / repulseRadius) * 0.85;
            const nxDir = dx / dist;
            const nyDir = dy / dist;
            p.vx -= nxDir * push + nyDir * push * 0.25;
            p.vy -= nyDir * push - nxDir * push * 0.25;
          }
        }
      }

      // Velocity damping
      const damping = this.pointer.holding ? 0.91 : voiceState === "thinking" ? 0.89 : 0.94;
      p.vx *= damping;
      p.vy *= damping;

      p.x += p.vx;
      p.y += p.vy;

      // Wrap smoothly in idle fluid mode
      if (voiceState === "idle" && mode !== "neural") {
        if (p.x < -20) p.x = this.width + 20;
        if (p.x > this.width + 20) p.x = -20;
        if (p.y < -20) p.y = this.height + 20;
        if (p.y > this.height + 20) p.y = -20;
      }
    }
  }

  private draw(isStatic = false): void {
    const { theme, mode, voiceState } = this.options;
    const isDark = theme === "dark";
    const ctx = this.ctx;
    const audioLevel = Math.min(1, Math.max(0, this.options.getAudioLevel?.() ?? 0));

    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle atmospheric core behind the hero title
    const cx = this.width * 0.52;
    const cy = this.height * 0.46;
    const haloRadius = Math.min(this.width, this.height) * 0.44;
    const bgGlow = ctx.createRadialGradient(cx, cy, 12, cx, cy, haloRadius);
    if (isDark) {
      bgGlow.addColorStop(0, voiceState === "listening" ? "rgba(201,24,43,0.16)" : "rgba(229,184,105,0.09)");
      bgGlow.addColorStop(0.55, "rgba(158,27,36,0.045)");
      bgGlow.addColorStop(1, "rgba(24,9,13,0)");
    } else {
      bgGlow.addColorStop(0, voiceState === "listening" ? "rgba(201,24,43,0.09)" : "rgba(176,131,54,0.07)");
      bgGlow.addColorStop(0.55, "rgba(201,24,43,0.025)");
      bgGlow.addColorStop(1, "rgba(251,248,243,0)");
    }
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, this.width, this.height);

    // Apply Theme-Specific Blend Mode (Dark: lighter, Light: multiply)
    ctx.globalCompositeOperation = isDark ? "lighter" : "multiply";

    const ambientDim = mode === "ambient" ? 0.38 : 1;

    // Select exact Design System particle colors per theme & state
    let primaryColor = isDark ? "#E5B869" : "#171412";
    let secondaryColor = isDark ? "#FBF5EE" : "#C9182B";
    let primaryAlpha = (isDark ? 0.28 : 0.2) * ambientDim;
    let secondaryAlpha = (isDark ? 0.2 : 0.24) * ambientDim;
    const split = isDark ? 0.7 : 0.65;

    if (voiceState === "listening") {
      primaryColor = isDark ? "#E5B869" : "#C9182B";
      secondaryColor = isDark ? "#C9182B" : "#4E4640";
      primaryAlpha = isDark ? 0.5 : 0.34;
      secondaryAlpha = isDark ? 0.36 : 0.24;
    } else if (voiceState === "thinking") {
      primaryColor = isDark ? "#FBF5EE" : "#B08336";
      secondaryColor = isDark ? "#E5B869" : "#171412";
      primaryAlpha = isDark ? 0.44 : 0.34;
      secondaryAlpha = isDark ? 0.48 : 0.26;
    } else if (voiceState === "speaking") {
      primaryColor = isDark ? "#E5B869" : "#C9182B";
      secondaryColor = isDark ? "#D6C7C2" : "#B08336";
      primaryAlpha = isDark ? 0.42 : 0.32;
      secondaryAlpha = isDark ? 0.3 : 0.28;
    }

    const pFill = hexToRgba(primaryColor, primaryAlpha);
    const sFill = hexToRgba(secondaryColor, secondaryAlpha);

    // Draw particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const speedBoost = isStatic ? 0 : Math.min(2.2, Math.hypot(p.vx, p.vy) * 0.25);
      const radius = p.size + (voiceState === "listening" ? audioLevel * 1.1 : 0);

      ctx.fillStyle = p.tone < split ? pFill : sFill;
      ctx.beginPath();
      if (speedBoost > 0.45) {
        // Soft ribbon streak during fast repulsion/vortex motion
        ctx.strokeStyle = p.tone < split ? pFill : sFill;
        ctx.lineWidth = radius * 0.9;
        ctx.moveTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else {
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Neural constellation hairline connectors in neural/thinking/static modes
    if (mode === "neural" || voiceState === "thinking" || isStatic) {
      const maxConnect = Math.min(this.particles.length, isStatic ? 120 : 185);
      const threshold = mode === "neural" ? 86 : 68;
      const lineHex = isDark ? "#E5B869" : "#B08336";
      const lineMaxAlpha = (isDark ? 0.22 : 0.17) * ambientDim;

      ctx.lineWidth = 0.7;
      for (let i = 0; i < maxConnect; i++) {
        const a = this.particles[i];
        for (let j = i + 1; j < maxConnect; j++) {
          const b = this.particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < threshold) {
            const alpha = (1 - d / threshold) * lineMaxAlpha;
            ctx.strokeStyle = hexToRgba(lineHex, alpha);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
    }

    // Audio-reactive central rings for Listening / Speaking
    if (voiceState === "listening" || voiceState === "speaking") {
      const ringBase = Math.min(this.width, this.height) * 0.16;
      const ringColor = isDark
        ? voiceState === "listening"
          ? "#C9182B"
          : "#E5B869"
        : voiceState === "listening"
          ? "#C9182B"
          : "#B08336";

      for (let r = 0; r < 3; r++) {
        const phase = (this.time * 1.4 + r * 0.45) % 1;
        const rad = ringBase * (0.72 + phase * 0.65) + audioLevel * 28;
        ctx.strokeStyle = hexToRgba(ringColor, (1 - phase) * (isDark ? 0.45 : 0.35));
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Gravity well vortex flare on click-and-hold
    if (this.pointer.holding && this.pointer.active) {
      const flareRad = 65 + this.pointer.holdTime * 48;
      const coreGrad = ctx.createRadialGradient(
        this.pointer.x,
        this.pointer.y,
        4,
        this.pointer.x,
        this.pointer.y,
        flareRad
      );
      if (isDark) {
        coreGrad.addColorStop(0, "rgba(240, 202, 130, 0.72)");
        coreGrad.addColorStop(0.42, "rgba(158, 27, 36, 0.36)");
        coreGrad.addColorStop(1, "rgba(158, 27, 36, 0)");
      } else {
        coreGrad.addColorStop(0, "rgba(201, 24, 43, 0.46)");
        coreGrad.addColorStop(0.48, "rgba(23, 20, 18, 0.16)");
        coreGrad.addColorStop(1, "rgba(23, 20, 18, 0)");
      }
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(this.pointer.x, this.pointer.y, flareRad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shockwave burst rings on release
    for (const sw of this.shockwaves) {
      ctx.strokeStyle = hexToRgba(isDark ? "#F0CA82" : "#C9182B", sw.life * 0.55);
      ctx.lineWidth = 2 * sw.life + 0.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "source-over";
  }
}
