import { useCallback, useEffect, useRef, useState } from "react";
import {
  Crosshair,
  Flame,
  Play,
  RotateCcw,
  ShieldAlert,
  Snowflake,
  Zap,
} from "lucide-react";
import { usePortfolio } from "../../context/PortfolioContext";

type BugKind = "runner" | "crawler" | "tank" | "boss";
type WeaponMode = "laser" | "satellite";
type GamePhase = "ready" | "playing" | "gameover";

interface BugSpec {
  kind: BugKind;
  maxHp: number;
  baseSpeed: number; // px/sec in virtual 820x420 arena
  radius: number;
  score: number;
  bodyColor: string;
  trimColor: string;
}

const ARENA_W = 820;
const ARENA_H = 420;
const BREACH_X = 112;
const TURRET_X = 768;
const TURRET_Y = ARENA_H * 0.5;
const DEFENSE_LINE_X = 742;
const SATELLITE_RADIUS = 104;

const FREEZE_DURATION = 4;
const FREEZE_COOLDOWN = 15;
const SATELLITE_COOLDOWN = 10;
const NUKE_COOLDOWN = 30;
const BOSS_INTERVAL = 30;

const BUG_SPECS: Record<BugKind, BugSpec> = {
  runner: {
    kind: "runner",
    maxHp: 1,
    baseSpeed: 108,
    radius: 13,
    score: 10,
    bodyColor: "#E5B869", // Champagne Gold
    trimColor: "#FBF5EE",
  },
  crawler: {
    kind: "crawler",
    maxHp: 2,
    baseSpeed: 64,
    radius: 16,
    score: 20,
    bodyColor: "#B08336", // Antique Bronze
    trimColor: "#F0CA82",
  },
  tank: {
    kind: "tank",
    maxHp: 6,
    baseSpeed: 38,
    radius: 22,
    score: 60,
    bodyColor: "#6B4349", // Oxblood Slate
    trimColor: "#D6C7C2",
  },
  boss: {
    kind: "boss",
    maxHp: 20,
    baseSpeed: 22,
    radius: 34,
    score: 250,
    bodyColor: "#C9182B", // Venetian Ruby
    trimColor: "#F0CA82",
  },
};

interface BugEntity {
  id: number;
  kind: BugKind;
  x: number;
  y: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  legPhase: number;
  hitFlash: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface LaserBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface OrbitalStrike {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface WireDef {
  anchorX: number;
  anchorY: number;
  len: number;
  color: string;
  phase: number;
  swayAmp: number;
}

const HANGING_WIRES: WireDef[] = [
  { anchorX: 16, anchorY: 26, len: 92, color: "#C9182B", phase: 0.2, swayAmp: 8 },
  { anchorX: 34, anchorY: 54, len: 74, color: "#E5B869", phase: 1.4, swayAmp: 7 },
  { anchorX: 22, anchorY: 164, len: 68, color: "#D6C7C2", phase: 2.6, swayAmp: 6 },
  { anchorX: 48, anchorY: 212, len: 86, color: "#B08336", phase: 3.7, swayAmp: 9 },
  { anchorX: 28, anchorY: 318, len: 76, color: "#9E8681", phase: 4.5, swayAmp: 7 },
  { anchorX: 14, anchorY: 368, len: 42, color: "#A51222", phase: 5.4, swayAmp: 5 },
];

// Deterministic jagged tear polygon for the broken left side of the website
const TEAR_POINTS: [number, number][] = [
  [0, 0],
  [92, 0],
  [78, 38],
  [104, 72],
  [82, 114],
  [112, 156],
  [88, 204],
  [116, 248],
  [86, 294],
  [108, 344],
  [82, 384],
  [96, 420],
  [0, 420],
];

interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  health: number;
  elapsedSec: number;
  kills: number;
  freezeActive: number;
  freezeCd: number;
  satelliteCd: number;
  nukeCd: number;
  nextBossIn: number;
  weaponMode: WeaponMode;
  paused: boolean;
}

const BEST_SCORE_KEY = "suyash-robo-bug-best";

function readBestScore(): number {
  try {
    const val = Number(localStorage.getItem(BEST_SCORE_KEY) ?? "0");
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(score));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function RoboBugDefence() {
  const { theme, highlightGamePulse } = usePortfolio();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nextIdRef = useRef(1);

  // Mutable simulation state inside ref for crisp 60fps canvas loop with zero React thrashing
  const stateRef = useRef({
    phase: "ready" as GamePhase,
    score: 0,
    bestScore: readBestScore(),
    health: 100,
    elapsed: 0,
    kills: 0,
    spawnTimer: 0.9,
    bossTimer: BOSS_INTERVAL,
    freezeActive: 0,
    freezeCd: 0,
    satelliteCd: 0,
    nukeCd: 0,
    weaponMode: "laser" as WeaponMode,
    turretAngle: Math.PI,
    turretRecoil: 0,
    screenShake: 0,
    nukeFlash: 0,
    breachFlash: 0,
    wireClock: 0,
    sparkTimer: 0.25,
    pointerX: ARENA_W * 0.45,
    pointerY: ARENA_H * 0.5,
    pointerInside: false,
    inView: true,
    tabVisible: true,
    bugs: [] as BugEntity[],
    particles: [] as Particle[],
    beams: [] as LaserBeam[],
    strikes: [] as OrbitalStrike[],
    hudSyncTimer: 0,
  });

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    phase: "ready",
    score: 0,
    bestScore: readBestScore(),
    health: 100,
    elapsedSec: 0,
    kills: 0,
    freezeActive: 0,
    freezeCd: 0,
    satelliteCd: 0,
    nukeCd: 0,
    nextBossIn: BOSS_INTERVAL,
    weaponMode: "laser",
    paused: false,
  }));

  const pushHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      phase: s.phase,
      score: s.score,
      bestScore: s.bestScore,
      health: Math.max(0, Math.round(s.health)),
      elapsedSec: Math.floor(s.elapsed),
      kills: s.kills,
      freezeActive: s.freezeActive,
      freezeCd: s.freezeCd,
      satelliteCd: s.satelliteCd,
      nukeCd: s.nukeCd,
      nextBossIn: Math.max(0, Math.ceil(s.bossTimer)),
      weaponMode: s.weaponMode,
      paused: s.phase === "playing" && (!s.inView || !s.tabVisible),
    });
  }, []);

  const spawnBurst = useCallback(
    (x: number, y: number, color: string, count: number, speed = 130) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const mag = (0.35 + Math.random() * 0.9) * speed;
        const maxLife = 0.22 + Math.random() * 0.34;
        s.particles.push({
          x,
          y,
          vx: Math.cos(a) * mag,
          vy: Math.sin(a) * mag,
          life: maxLife,
          maxLife,
          color,
          size: 1.8 + Math.random() * 2.8,
        });
      }
    },
    []
  );

  const spawnBug = useCallback((kind: BugKind) => {
    const s = stateRef.current;
    const spec = BUG_SPECS[kind];
    // Speed scales smoothly up over time (caps at 2.15x so game stays fair)
    const speedMult = Math.min(2.15, 1 + s.elapsed * 0.011);
    const margin = spec.radius + 32;
    const y = margin + Math.random() * (ARENA_H - margin * 2);

    s.bugs.push({
      id: nextIdRef.current++,
      kind,
      x: BREACH_X - spec.radius * 0.4,
      y,
      vy: (Math.random() - 0.5) * (kind === "runner" ? 36 : 16),
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      speed: spec.baseSpeed * speedMult,
      radius: spec.radius,
      legPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
    });
  }, []);

  const damageBug = useCallback(
    (bug: BugEntity, dmg: number, hitColor: string) => {
      const s = stateRef.current;
      bug.hp -= dmg;
      bug.hitFlash = 0.14;
      if (bug.hp <= 0) {
        s.score += BUG_SPECS[bug.kind].score;
        s.kills += 1;
        if (s.score > s.bestScore) {
          s.bestScore = s.score;
          saveBestScore(s.bestScore);
        }
        spawnBurst(
          bug.x,
          bug.y,
          BUG_SPECS[bug.kind].bodyColor,
          bug.kind === "boss" ? 30 : 12,
          bug.kind === "boss" ? 210 : 145
        );
      } else {
        spawnBurst(bug.x, bug.y, hitColor, 5, 95);
      }
    },
    [spawnBurst]
  );

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = "playing";
    s.score = 0;
    s.health = 100;
    s.elapsed = 0;
    s.kills = 0;
    s.spawnTimer = 0.65;
    s.bossTimer = BOSS_INTERVAL;
    s.freezeActive = 0;
    s.freezeCd = 0;
    s.satelliteCd = 0;
    s.nukeCd = 0;
    s.weaponMode = "laser";
    s.turretRecoil = 0;
    s.screenShake = 0;
    s.nukeFlash = 0;
    s.breachFlash = 0;
    s.bugs = [];
    s.particles = [];
    s.beams = [];
    s.strikes = [];

    // Seed an opening crawler + runner so the arena feels alive instantly
    spawnBug("crawler");
    spawnBug("runner");
    pushHud();
  }, [pushHud, spawnBug]);

  const activateFreeze = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "playing" || s.freezeCd > 0) return;
    s.freezeActive = FREEZE_DURATION;
    s.freezeCd = FREEZE_COOLDOWN;
    s.weaponMode = "laser";
    for (const b of s.bugs) {
      spawnBurst(b.x, b.y, "#D6C7C2", 7, 85);
    }
    pushHud();
  }, [pushHud, spawnBurst]);

  const toggleSatelliteMode = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "playing" || s.satelliteCd > 0) return;
    s.weaponMode = s.weaponMode === "satellite" ? "laser" : "satellite";
    pushHud();
  }, [pushHud]);

  const activateNuke = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "playing" || s.nukeCd > 0) return;
    s.nukeCd = NUKE_COOLDOWN;
    s.weaponMode = "laser";
    s.nukeFlash = 0.9;
    s.screenShake = 14;

    for (const b of s.bugs) {
      if (b.hp > 0) {
        damageBug(b, 20, "#FDE68A");
      }
    }
    s.bugs = s.bugs.filter((b) => b.hp > 0);
    pushHud();
  }, [damageBug, pushHud]);

  const toArenaCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * ARENA_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * ARENA_H,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toArenaCoords(e.clientX, e.clientY);
    const s = stateRef.current;
    s.pointerX = pt.x;
    s.pointerY = pt.y;
    s.pointerInside = true;
    s.turretAngle = Math.atan2(pt.y - TURRET_Y, pt.x - TURRET_X);
  };

  const handleCanvasPointerLeave = () => {
    stateRef.current.pointerInside = false;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== "playing") return;
    const pt = toArenaCoords(e.clientX, e.clientY);
    s.pointerX = pt.x;
    s.pointerY = pt.y;
    s.turretAngle = Math.atan2(pt.y - TURRET_Y, pt.x - TURRET_X);

    // Satellite orbital strike mode (8 damage in radius)
    if (s.weaponMode === "satellite" && s.satelliteCd <= 0) {
      s.satelliteCd = SATELLITE_COOLDOWN;
      s.weaponMode = "laser";
      s.screenShake = 9;
      s.strikes.push({
        x: pt.x,
        y: pt.y,
        radius: SATELLITE_RADIUS,
        life: 0.55,
        maxLife: 0.55,
      });

      for (const b of s.bugs) {
        if (b.hp <= 0) continue;
        const d = Math.hypot(b.x - pt.x, b.y - pt.y);
        if (d <= SATELLITE_RADIUS + b.radius) {
          damageBug(b, 8, "#E5B869");
        }
      }
      s.bugs = s.bugs.filter((b) => b.hp > 0);
      spawnBurst(pt.x, pt.y, "#E5B869", 24, 200);
      pushHud();
      return;
    }

    // Standard Laser (1 damage, no cooldown, generous touch hit padding)
    s.turretRecoil = 7;
    const barrelLen = 30;
    const muzzleX = TURRET_X + Math.cos(s.turretAngle) * barrelLen;
    const muzzleY = TURRET_Y + Math.sin(s.turretAngle) * barrelLen;
    const isDark = themeRef.current === "dark";

    // Pick closest bug under pointer (favoring bugs inside generous touch tolerance)
    let hitBug: BugEntity | null = null;
    let bestDist = Infinity;
    const touchPad = e.pointerType === "touch" ? 20 : 12;
    for (const b of s.bugs) {
      if (b.hp <= 0) continue;
      const d = Math.hypot(b.x - pt.x, b.y - pt.y);
      if (d <= b.radius + touchPad && d < bestDist) {
        bestDist = d;
        hitBug = b;
      }
    }

    const endX = hitBug ? hitBug.x : pt.x;
    const endY = hitBug ? hitBug.y : pt.y;
    s.beams.push({
      x1: muzzleX,
      y1: muzzleY,
      x2: endX,
      y2: endY,
      life: 0.14,
      maxLife: 0.14,
      color: isDark ? "#E5B869" : "#C9182B",
      width: hitBug ? 4 : 2.5,
    });

    if (hitBug) {
      damageBug(hitBug, 1, isDark ? "#F0CA82" : "#C9182B");
      s.bugs = s.bugs.filter((b) => b.hp > 0);
      pushHud();
    } else {
      spawnBurst(endX, endY, isDark ? "#E5B869" : "#C9182B", 4, 70);
    }
  };

  // Visibility & Off-screen pause observers
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.some((entry) => entry.isIntersecting);
        stateRef.current.inView = vis;
        pushHud();
      },
      { threshold: 0.08 }
    );
    io.observe(section);

    const onVis = () => {
      stateRef.current.tabVisible = !document.hidden;
      pushHud();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pushHud]);

  // Main 60fps simulation + canvas renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawArena = () => {
      const s = stateRef.current;
      const isDark = themeRef.current === "dark";

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(ARENA_W * dpr);
      const targetH = Math.round(ARENA_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.save();
      if (s.screenShake > 0.2) {
        ctx.translate(
          (Math.random() - 0.5) * s.screenShake,
          (Math.random() - 0.5) * s.screenShake
        );
      }

      // 1. Arena backdrop
      ctx.fillStyle = isDark ? "#1B0A0E" : "#F4EFE6";
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Subtle architectural grid
      ctx.strokeStyle = isDark ? "rgba(251,245,238,0.045)" : "rgba(23,20,18,0.055)";
      ctx.lineWidth = 1;
      for (let gx = 40; gx < ARENA_W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, ARENA_H);
        ctx.stroke();
      }
      for (let gy = 40; gy < ARENA_H; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(ARENA_W, gy);
        ctx.stroke();
      }

      // Defense boundary dashed line near right laser gun
      ctx.strokeStyle = isDark ? "rgba(201,24,43,0.45)" : "rgba(201,24,43,0.35)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(DEFENSE_LINE_X, 0);
      ctx.lineTo(DEFENSE_LINE_X, ARENA_H);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Broken left side ("404 BROKEN" tear + cavity + hanging wires + sparks)
      ctx.save();
      ctx.beginPath();
      TEAR_POINTS.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      // Deep dark interior void behind torn webpage
      const cavityGrad = ctx.createLinearGradient(0, 0, 120, 0);
      cavityGrad.addColorStop(0, isDark ? "#080304" : "#1D1514");
      cavityGrad.addColorStop(1, isDark ? "#130709" : "#2D2120");
      ctx.fillStyle = cavityGrad;
      ctx.fill();

      // Subtle torn-paper white/gold lip border
      ctx.strokeStyle = isDark ? "rgba(229,184,105,0.45)" : "rgba(23,20,18,0.55)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Broken circuit traces peeking inside the tear
      ctx.strokeStyle = "rgba(201,24,43,0.3)";
      ctx.lineWidth = 1;
      for (const cy of [95, 195, 295]) {
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(38, cy);
        ctx.lineTo(52, cy + 14);
        ctx.lineTo(86, cy + 14);
        ctx.stroke();
      }

      // Bold "404 BROKEN" label inside the torn cavity
      ctx.save();
      ctx.translate(44, ARENA_H * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "#EF4444";
      ctx.font = '700 26px "JetBrains Mono", monospace';
      ctx.fillText("404", 0, -4);
      ctx.fillStyle = "rgba(251,245,238,0.72)";
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText("BROKEN", 0, 12);
      ctx.restore();
      ctx.restore();

      // Hanging colored wires swaying gently from the torn edge
      for (const w of HANGING_WIRES) {
        const sway = Math.sin(s.wireClock * 1.9 + w.phase) * w.swayAmp;
        const endX = w.anchorX + 18 + sway;
        const endY = w.anchorY + w.len;
        const cpX = w.anchorX + 6 + sway * 0.45;
        const cpY = w.anchorY + w.len * 0.55;

        ctx.strokeStyle = w.color;
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(w.anchorX, w.anchorY);
        ctx.quadraticCurveTo(cpX, cpY, endX, endY);
        ctx.stroke();

        // Exposed frayed copper tip
        ctx.fillStyle = "#FDE68A";
        ctx.beginPath();
        ctx.arc(endX, endY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Freeze veil matching theme neutrals when active
      if (s.freezeActive > 0) {
        const alpha = Math.min(0.24, (s.freezeActive / FREEZE_DURATION) * 0.22 + 0.06);
        ctx.fillStyle = isDark
          ? `rgba(214, 199, 194, ${alpha.toFixed(3)})`
          : `rgba(122, 112, 103, ${alpha.toFixed(3)})`;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      }

      // 4. Orbital Satellite Strikes
      for (const st of s.strikes) {
        const t = st.life / st.maxLife;
        // Vertical orbital beam from sky
        const beamGrad = ctx.createLinearGradient(st.x - 28, 0, st.x + 28, 0);
        beamGrad.addColorStop(0, "rgba(229,184,105,0)");
        beamGrad.addColorStop(0.5, `rgba(251,245,238,${(t * 0.9).toFixed(3)})`);
        beamGrad.addColorStop(1, "rgba(229,184,105,0)");
        ctx.fillStyle = beamGrad;
        ctx.fillRect(st.x - 28 * t, 0, 56 * t, st.y);

        // Expanding shockwave radius ring
        ctx.strokeStyle = `rgba(229,184,105,${(t * 0.95).toFixed(3)})`;
        ctx.lineWidth = 3 * t + 1;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.radius * (0.45 + 0.55 * (1 - t)), 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(229,184,105,${(t * 0.22).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Draw Robo Bugs with articulated legs & health bars
      for (const b of s.bugs) {
        const spec = BUG_SPECS[b.kind];
        const frozen = s.freezeActive > 0;
        const body =
          b.hitFlash > 0
            ? "#FBF5EE"
            : frozen
              ? isDark
                ? "#9E8681"
                : "#7A7067"
              : spec.bodyColor;
        const trim = frozen ? "#FBF5EE" : spec.trimColor;

        ctx.save();
        ctx.translate(b.x, b.y);

        // Articulated mechanical legs (3 pairs)
        ctx.strokeStyle = isDark ? "rgba(251,245,238,0.65)" : "rgba(23,20,18,0.65)";
        ctx.lineWidth = b.kind === "boss" ? 3 : 1.8;
        for (const side of [-1, 1]) {
          for (let li = -1; li <= 1; li++) {
            const swing = frozen ? 0 : Math.sin(b.legPhase + li * 1.4 + side) * 4;
            const lx = li * b.radius * 0.52;
            ctx.beginPath();
            ctx.moveTo(lx, side * b.radius * 0.5);
            ctx.lineTo(lx + swing * 0.5, side * (b.radius + 5));
            ctx.lineTo(lx + swing, side * (b.radius + 8));
            ctx.stroke();
          }
        }

        // Boss menacing front pincers / horns
        if (b.kind === "boss") {
          ctx.strokeStyle = trim;
          ctx.lineWidth = 3.2;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(b.radius * 0.72, side * 12);
            ctx.lineTo(b.radius + 12, side * 18);
            ctx.lineTo(b.radius + 17, side * 8);
            ctx.stroke();
          }
        }

        // Armored chassis body
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.radius, b.radius * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isDark ? "#18090D" : "#171412";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Carapace ridge / metallic highlight
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-b.radius * 0.55, 0);
        ctx.lineTo(b.radius * 0.45, 0);
        ctx.stroke();

        // Glowing forward sensor eyes
        ctx.fillStyle = frozen ? "#FFFFFF" : "#18090D";
        ctx.beginPath();
        ctx.arc(b.radius * 0.55, -b.radius * 0.22, Math.max(2.2, b.radius * 0.14), 0, Math.PI * 2);
        ctx.arc(b.radius * 0.55, b.radius * 0.22, Math.max(2.2, b.radius * 0.14), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Crisp health bar directly above EVERY bug
        const barW = Math.max(24, b.radius * 2.1);
        const barH = b.kind === "boss" ? 6 : 4;
        const barX = b.x - barW * 0.5;
        const barY = b.y - b.radius - 13;
        const pct = Math.max(0, b.hp / b.maxHp);

        ctx.fillStyle = "rgba(0,0,0,0.58)";
        ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
        ctx.fillStyle = pct > 0.5 ? "#4ADE80" : pct > 0.25 ? "#F59E0B" : "#EF4444";
        ctx.fillRect(barX, barY, barW * pct, barH);
      }

      // 6. Laser Beams
      for (const bm of s.beams) {
        const t = bm.life / bm.maxLife;
        ctx.strokeStyle = bm.color;
        ctx.globalAlpha = t;
        ctx.lineWidth = bm.width * t + 1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        ctx.lineTo(bm.x2, bm.y2);
        ctx.stroke();

        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = Math.max(1, bm.width * 0.35 * t);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 7. Articulated Right-Side Laser Gun Turret
      ctx.save();
      ctx.translate(TURRET_X, TURRET_Y);

      // Base mounting plate
      ctx.fillStyle = isDark ? "#2A1219" : "#FFFFFF";
      ctx.strokeStyle = isDark ? "#E5B869" : "#C9182B";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating barrel
      ctx.rotate(s.turretAngle);
      const kick = s.turretRecoil;
      ctx.fillStyle = isDark ? "#E5B869" : "#C9182B";
      ctx.fillRect(-kick, -6, 34, 12);
      ctx.fillStyle = isDark ? "#FBF5EE" : "#171412";
      ctx.fillRect(24 - kick, -3.5, 10, 7);

      // Core lens
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? "#C9182B" : "#B08336";
      ctx.fill();
      ctx.restore();

      // 8. Satellite targeting reticle when armed
      if (s.phase === "playing" && s.weaponMode === "satellite" && s.pointerInside) {
        ctx.strokeStyle = isDark ? "#E5B869" : "#C9182B";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(s.pointerX, s.pointerY, SATELLITE_RADIUS, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = isDark ? "rgba(229,184,105,0.12)" : "rgba(201,24,43,0.10)";
        ctx.beginPath();
        ctx.arc(s.pointerX, s.pointerY, SATELLITE_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(s.pointerX - 12, s.pointerY);
        ctx.lineTo(s.pointerX + 12, s.pointerY);
        ctx.moveTo(s.pointerX, s.pointerY - 12);
        ctx.lineTo(s.pointerX, s.pointerY + 12);
        ctx.stroke();
      }

      // 9. Sparks & impact particles
      for (const p of s.particles) {
        const t = p.life / p.maxLife;
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * t + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 10. Full-arena flashes (Nuke white/gold flash & breach red edge flash)
      if (s.nukeFlash > 0.01) {
        ctx.fillStyle = `rgba(251, 245, 238, ${(s.nukeFlash * 0.72).toFixed(3)})`;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      }
      if (s.breachFlash > 0.01) {
        ctx.fillStyle = `rgba(239, 68, 68, ${(s.breachFlash * 0.35).toFixed(3)})`;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      const s = stateRef.current;

      const isActiveView = s.inView && s.tabVisible;

      if (isActiveView) {
        s.wireClock += dt;

        // Ambient sparks from broken hanging wires
        s.sparkTimer -= dt;
        if (s.sparkTimer <= 0) {
          s.sparkTimer = 0.22 + Math.random() * 0.45;
          const w = HANGING_WIRES[Math.floor(Math.random() * HANGING_WIRES.length)];
          const sway = Math.sin(s.wireClock * 1.9 + w.phase) * w.swayAmp;
          spawnBurst(w.anchorX + 18 + sway, w.anchorY + w.len, "#FDE68A", 3, 75);
        }

        if (s.phase === "playing") {
          s.elapsed += dt;

          // Weapon cooldowns & active freeze timer
          if (s.freezeActive > 0) s.freezeActive = Math.max(0, s.freezeActive - dt);
          if (s.freezeCd > 0) s.freezeCd = Math.max(0, s.freezeCd - dt);
          if (s.satelliteCd > 0) s.satelliteCd = Math.max(0, s.satelliteCd - dt);
          if (s.nukeCd > 0) s.nukeCd = Math.max(0, s.nukeCd - dt);

          const isFrozen = s.freezeActive > 0;

          if (!isFrozen) {
            // Spawning accelerates over time (from ~1.55s down to ~0.48s)
            s.spawnTimer -= dt;
            if (s.spawnTimer <= 0) {
              const interval = Math.max(0.48, 1.55 - s.elapsed * 0.012);
              s.spawnTimer = interval;

              const roll = Math.random();
              if (roll < 0.42) spawnBug("runner");
              else if (roll < 0.80) spawnBug("crawler");
              else spawnBug("tank");
            }

            // Boss arrives every 30 seconds
            s.bossTimer -= dt;
            if (s.bossTimer <= 0) {
              s.bossTimer = BOSS_INTERVAL;
              spawnBug("boss");
            }

            // Move bugs toward the right laser gun
            for (const b of s.bugs) {
              b.x += b.speed * dt;
              b.y += b.vy * dt;
              b.legPhase += dt * (b.speed * 0.22);

              // Bounce gently within top/bottom walls
              const pad = b.radius + 14;
              if (b.y < pad) {
                b.y = pad;
                b.vy = Math.abs(b.vy);
              } else if (b.y > ARENA_H - pad) {
                b.y = ARENA_H - pad;
                b.vy = -Math.abs(b.vy);
              }
            }

            // Check bugs breaching the right-side defense line (removes maxHp x 4% health)
            const remaining: BugEntity[] = [];
            for (const b of s.bugs) {
              if (b.x + b.radius >= DEFENSE_LINE_X) {
                const dmg = b.maxHp * 4;
                s.health = Math.max(0, s.health - dmg);
                s.breachFlash = 0.85;
                s.screenShake = Math.max(s.screenShake, 10);
                spawnBurst(DEFENSE_LINE_X, b.y, "#EF4444", 16, 160);
              } else {
                remaining.push(b);
              }
            }
            s.bugs = remaining;

            if (s.health <= 0) {
              s.health = 0;
              s.phase = "gameover";
              s.weaponMode = "laser";
              if (s.score > s.bestScore) {
                s.bestScore = s.score;
                saveBestScore(s.bestScore);
              }
              pushHud();
            }
          }

          // Decay bug hit flashes
          for (const b of s.bugs) {
            if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
          }

          // Throttle React HUD updates (~10Hz) for buttery 60fps canvas performance
          s.hudSyncTimer += dt;
          if (s.hudSyncTimer >= 0.1) {
            s.hudSyncTimer = 0;
            pushHud();
          }
        }

        // Decay visual FX
        s.turretRecoil = Math.max(0, s.turretRecoil - dt * 42);
        s.screenShake = Math.max(0, s.screenShake - dt * 32);
        s.nukeFlash = Math.max(0, s.nukeFlash - dt * 2.2);
        s.breachFlash = Math.max(0, s.breachFlash - dt * 2.4);

        s.beams = s.beams.filter((bm) => {
          bm.life -= dt;
          return bm.life > 0;
        });
        s.strikes = s.strikes.filter((st) => {
          st.life -= dt;
          return st.life > 0;
        });
        s.particles = s.particles.filter((p) => {
          p.life -= dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          return p.life > 0;
        });

        drawArena();
      }

      rafId = requestAnimationFrame(tick);
    };

    drawArena();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pushHud, spawnBug, spawnBurst]);

  const formatTimer = (sec: number) => `${Math.ceil(sec)}s`;

  return (
    <section ref={sectionRef} id="play" className="relative scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div
          className={`rounded-[16px] border bg-[var(--surface-card)] p-5 sm:p-7 shadow-[var(--shadow-card)] transition-all duration-300 ${
            highlightGamePulse
              ? "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40"
              : "border-[var(--border-subtle)]"
          }`}
        >
          {/* Header & Live Telemetry */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-tinted)] px-3 py-1">
                <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span className="type-micro text-[var(--accent-primary)]">
                  2D Browser Game · Zero Server Calls
                </span>
              </div>
              <h2 className="type-h2 mt-3 text-[var(--text-primary)]">
                Robo Bug <span className="italic">Defence</span>
              </h2>
              <p className="mt-1.5 max-w-xl text-sm text-[var(--text-secondary)]">
                Bugs are pouring out of a torn <span className="font-mono text-[var(--accent-secondary)]">404 BROKEN</span> hole on the left. Click or tap to zap them before they breach your laser gun!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 self-start lg:self-end">
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-center">
                <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Score
                </p>
                <p className="font-[var(--font-serif)] text-2xl font-semibold text-[var(--accent-primary)]">
                  {hud.score}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-center">
                <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Best
                </p>
                <p className="font-[var(--font-serif)] text-2xl font-semibold text-[var(--text-primary)]">
                  {hud.bestScore}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-center min-w-[78px]">
                <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Boss In
                </p>
                <p className="font-mono text-lg font-semibold text-[var(--accent-secondary)]">
                  {hud.phase === "playing" ? `${hud.nextBossIn}s` : `${BOSS_INTERVAL}s`}
                </p>
              </div>
            </div>
          </div>

          {/* Website Health Bar */}
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[0.7rem]">
              <span className="uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                Website Health
              </span>
              <span
                className={
                  hud.health > 50
                    ? "text-[var(--status-ok)]"
                    : hud.health > 25
                      ? "text-[var(--status-warn)]"
                      : "text-[var(--status-err)]"
                }
              >
                {hud.health}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${hud.health}%`,
                  backgroundColor:
                    hud.health > 50
                      ? "var(--status-ok)"
                      : hud.health > 25
                        ? "var(--status-warn)"
                        : "var(--status-err)",
                }}
              />
            </div>
          </div>

          {/* Game Arena + Right-Side Weapon Buttons */}
          <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-stretch">
            {/* Interactive Canvas Container */}
            <div className="relative flex-1 overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
              <canvas
                ref={canvasRef}
                onPointerMove={handleCanvasPointerMove}
                onPointerLeave={handleCanvasPointerLeave}
                onPointerDown={handleCanvasPointerDown}
                style={{ touchAction: "manipulation" }}
                className={`block w-full aspect-[820/420] select-none ${
                  hud.phase === "playing"
                    ? hud.weaponMode === "satellite"
                      ? "cursor-crosshair"
                      : "cursor-pointer"
                    : "cursor-default"
                }`}
              />

              {/* Start Overlay */}
              {hud.phase === "ready" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/55 p-6 text-center backdrop-blur-[2px]">
                  <div>
                    <p className="font-mono text-[0.7rem] uppercase tracking-[0.16em] text-[#E5B869]">
                      Breach Detected · Left Wall
                    </p>
                    <h3 className="mt-1 font-[var(--font-serif)] text-3xl sm:text-4xl font-medium text-[#FBF5EE]">
                      Defend the Website
                    </h3>
                    <p className="mt-2 max-w-md text-xs sm:text-sm text-[#D6C7C2]">
                      Tap/click bugs to fire your laser. Use Freeze, Satellite Laser, and Nuke on
                      the right when waves pile up.
                    </p>
                  </div>
                  <button type="button" onClick={startGame} className="btn-primary px-7 py-3">
                    <Play className="h-4 w-4 fill-current" />
                    Start Defence
                  </button>
                </div>
              )}

              {/* Paused Overlay (off-screen or hidden tab) */}
              {hud.paused && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-[1px]">
                  <span className="rounded-full border border-[#E5B869]/60 bg-[#18090D]/90 px-4 py-1.5 font-mono text-xs uppercase tracking-[0.16em] text-[#E5B869]">
                    Paused
                  </span>
                </div>
              )}

              {/* Game Over Overlay */}
              {hud.phase === "gameover" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/70 p-6 text-center backdrop-blur-sm">
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#F87171]">
                    Website Crashed · 0% Health
                  </p>
                  <h3 className="font-[var(--font-serif)] text-3xl sm:text-4xl font-medium text-[#FBF5EE]">
                    Game Over
                  </h3>
                  <div className="flex flex-wrap justify-center gap-4 font-mono text-xs text-[#D6C7C2]">
                    <span>
                      Score: <strong className="text-[#E5B869]">{hud.score}</strong>
                    </span>
                    <span>
                      Bugs Squashed: <strong className="text-[#FBF5EE]">{hud.kills}</strong>
                    </span>
                    <span>
                      Survived: <strong className="text-[#FBF5EE]">{hud.elapsedSec}s</strong>
                    </span>
                  </div>
                  <button type="button" onClick={startGame} className="btn-primary px-7 py-3">
                    <RotateCcw className="h-4 w-4" />
                    Retry
                  </button>
                </div>
              )}

              {/* Armed Satellite Hint Pill */}
              {hud.phase === "playing" && hud.weaponMode === "satellite" && (
                <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border border-[var(--accent-primary)] bg-[var(--bg-canvas)]/90 px-3.5 py-1 font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[var(--accent-primary)]">
                  Tap an area to fire Satellite Laser
                </div>
              )}
            </div>

            {/* Right-Side Weapon Controls */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-[196px] lg:shrink-0 lg:grid-cols-1">
              {/* Laser */}
              <button
                type="button"
                disabled={hud.phase !== "playing"}
                onClick={() => {
                  stateRef.current.weaponMode = "laser";
                  pushHud();
                }}
                className={`flex flex-col items-start justify-between rounded-[12px] border p-3 text-left transition-all cursor-pointer disabled:opacity-50 ${
                  hud.weaponMode === "laser" && hud.phase === "playing"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/12"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-hover)]"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Zap className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Laser
                  </span>
                  <span className="font-mono text-[0.62rem] text-[var(--status-ok)]">READY</span>
                </div>
                <span className="mt-1 font-mono text-[0.62rem] text-[var(--text-muted)]">
                  1 DMG · No cooldown
                </span>
              </button>

              {/* Freeze */}
              <button
                type="button"
                disabled={hud.phase !== "playing" || hud.freezeCd > 0}
                onClick={activateFreeze}
                className="relative overflow-hidden flex flex-col items-start justify-between rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-left transition-all hover:border-[var(--border-hover)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {hud.freezeCd > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--text-secondary)]/15"
                    style={{ width: `${(hud.freezeCd / FREEZE_COOLDOWN) * 100}%` }}
                  />
                )}
                <div className="relative z-10 flex w-full items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Snowflake className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    Freeze
                  </span>
                  <span className="font-mono text-[0.62rem] text-[var(--text-secondary)]">
                    {hud.freezeActive > 0
                      ? `${formatTimer(hud.freezeActive)} ON`
                      : hud.freezeCd > 0
                        ? formatTimer(hud.freezeCd)
                        : "READY"}
                  </span>
                </div>
                <span className="relative z-10 mt-1 font-mono text-[0.62rem] text-[var(--text-muted)]">
                  Stop 4s · 15s CD
                </span>
              </button>

              {/* Satellite Laser */}
              <button
                type="button"
                disabled={hud.phase !== "playing" || hud.satelliteCd > 0}
                onClick={toggleSatelliteMode}
                className={`relative overflow-hidden flex flex-col items-start justify-between rounded-[12px] border p-3 text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  hud.weaponMode === "satellite"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/18 ring-1 ring-[var(--accent-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-hover)]"
                }`}
              >
                {hud.satelliteCd > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--accent-primary)]/18"
                    style={{ width: `${(hud.satelliteCd / SATELLITE_COOLDOWN) * 100}%` }}
                  />
                )}
                <div className="relative z-10 flex w-full items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Crosshair className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Satellite
                  </span>
                  <span className="font-mono text-[0.62rem] text-[var(--accent-primary)]">
                    {hud.weaponMode === "satellite"
                      ? "AIM"
                      : hud.satelliteCd > 0
                        ? formatTimer(hud.satelliteCd)
                        : "READY"}
                  </span>
                </div>
                <span className="relative z-10 mt-1 font-mono text-[0.62rem] text-[var(--text-muted)]">
                  8 DMG AoE · 10s CD
                </span>
              </button>

              {/* Nuke */}
              <button
                type="button"
                disabled={hud.phase !== "playing" || hud.nukeCd > 0}
                onClick={activateNuke}
                className="relative overflow-hidden flex flex-col items-start justify-between rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-left transition-all hover:border-[var(--accent-secondary)]/70 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {hud.nukeCd > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--accent-secondary)]/18"
                    style={{ width: `${(hud.nukeCd / NUKE_COOLDOWN) * 100}%` }}
                  />
                )}
                <div className="relative z-10 flex w-full items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Flame className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    Nuke
                  </span>
                  <span className="font-mono text-[0.62rem] text-[var(--accent-secondary)]">
                    {hud.nukeCd > 0 ? formatTimer(hud.nukeCd) : "READY"}
                  </span>
                </div>
                <span className="relative z-10 mt-1 font-mono text-[0.62rem] text-[var(--text-muted)]">
                  20 DMG All · 30s CD
                </span>
              </button>
            </div>
          </div>

          {/* Bug Legend Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-subtle)] pt-3.5 font-mono text-[0.66rem] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E5B869]" /> Runner (1 HP · fast)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B08336]" /> Crawler (2 HP)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#6B4349]" /> Tank (6 HP · slow)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C9182B]" /> Boss (20 HP · every 30s)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
