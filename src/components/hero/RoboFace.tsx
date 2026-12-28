import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react";
import { usePortfolio } from "../../context/PortfolioContext";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

type RoboKind = "hull" | "visor" | "eye" | "ear" | "collar" | "halo";
type MorphKind = "laptop" | "code" | "ring";

interface RoboNode {
  // Source shape: 3D RoboFace (scaled by homeUnit)
  x: number;
  y: number;
  z: number;
  headWeight: number;
  kind: RoboKind;
  size: number;
  // Target shape: 3D Laptop + floating </> Code Emblem (scaled by workUnit)
  tx: number;
  ty: number;
  tz: number;
  targetKind: MorphKind;
  // Load scatter starting position (viewport px)
  startX: number;
  startY: number;
  // Mid-morph swirling explosion vector (unit direction + radius factor)
  burstAngle: number;
  burstTilt: number;
  burstRadius: number;
  swirlSign: number;
  gatherDelay: number;
}

interface EdgeItem {
  a: number;
  b: number;
  kind: RoboKind | MorphKind;
}

export interface RoboFaceHandle {
  replayGather: () => void;
}

interface RoboFaceProps {
  anchorRef?: RefObject<HTMLDivElement | null>;
  targetAnchorRef?: RefObject<HTMLDivElement | null>;
  controlRef?: RefObject<RoboFaceHandle | null>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function rotateY(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}

function rotateX(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c };
}

/**
 * Generates exact 3D vertices & wireframe edges for a sculpted open Laptop
 * with a glowing floating </> code emblem on its screen.
 */
function buildLaptopTarget(): { points: (Vec3 & { kind: MorphKind })[]; edges: EdgeItem[] } {
  const points: (Vec3 & { kind: MorphKind })[] = [];
  const edges: EdgeItem[] = [];

  const push = (x: number, y: number, z: number, kind: MorphKind): number => {
    const idx = points.length;
    points.push({ x, y, z, kind });
    return idx;
  };

  const link = (a: number, b: number, kind: MorphKind) => {
    edges.push({ a, b, kind });
  };

  const sampleSegment = (p1: Vec3, p2: Vec3, steps: number, kind: MorphKind) => {
    let prev = -1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const id = push(lerp(p1.x, p2.x, t), lerp(p1.y, p2.y, t), lerp(p1.z, p2.z, t), kind);
      if (prev !== -1) link(prev, id, kind);
      prev = id;
    }
  };

  const sampleRect = (corners: [Vec3, Vec3, Vec3, Vec3], segs: number, kind: MorphKind) => {
    const ids: number[] = [];
    for (let c = 0; c < 4; c++) {
      const a = corners[c];
      const b = corners[(c + 1) % 4];
      for (let i = 0; i < segs; i++) {
        const t = i / segs;
        ids.push(push(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), kind));
      }
    }
    for (let i = 0; i < ids.length; i++) {
      link(ids[i], ids[(i + 1) % ids.length], kind);
    }
  };

  // 1. Open Laptop Lid / Screen Bezel (tilted slightly back in 3D)
  const lidTilt = -0.18;
  const lidY = -0.18;
  const lidZ = -0.22;
  const transformLid = (x: number, y: number, z: number): Vec3 => {
    const r = rotateX({ x, y, z }, lidTilt);
    return { x: r.x, y: r.y + lidY, z: r.z + lidZ };
  };

  // Outer bezel + back chassis shell for real 3D thickness
  const outerFront: [Vec3, Vec3, Vec3, Vec3] = [
    transformLid(-1.12, -0.72, 0.04),
    transformLid(1.12, -0.72, 0.04),
    transformLid(1.12, 0.56, 0.04),
    transformLid(-1.12, 0.56, 0.04),
  ];
  const outerBack: [Vec3, Vec3, Vec3, Vec3] = [
    transformLid(-1.12, -0.72, -0.06),
    transformLid(1.12, -0.72, -0.06),
    transformLid(1.12, 0.56, -0.06),
    transformLid(-1.12, 0.56, -0.06),
  ];
  const innerScreen: [Vec3, Vec3, Vec3, Vec3] = [
    transformLid(-0.98, -0.58, 0.05),
    transformLid(0.98, -0.58, 0.05),
    transformLid(0.98, 0.44, 0.05),
    transformLid(-0.98, 0.44, 0.05),
  ];

  sampleRect(outerFront, 8, "laptop");
  sampleRect(outerBack, 4, "laptop");
  sampleRect(innerScreen, 6, "laptop");

  // Corner depth struts connecting front lid to back lid
  for (let c = 0; c < 4; c++) {
    sampleSegment(outerFront[c], outerBack[c], 1, "laptop");
  }

  // 2. Sculpted Laptop Base / Keyboard Deck (angled forward cleanly in 3D)
  const hingeY = transformLid(0, 0.56, 0.02).y;
  const hingeZ = transformLid(0, 0.56, 0.02).z;
  const deckPts: [Vec3, Vec3, Vec3, Vec3] = [
    { x: -1.16, y: hingeY + 0.02, z: hingeZ },
    { x: 1.16, y: hingeY + 0.02, z: hingeZ },
    { x: 1.38, y: hingeY + 0.34, z: hingeZ + 1.02 },
    { x: -1.38, y: hingeY + 0.34, z: hingeZ + 1.02 },
  ];
  sampleRect(deckPts, 7, "laptop");

  // Lower thickness lip of base deck
  const lipLeft = push(-1.38, hingeY + 0.42, hingeZ + 1.02, "laptop");
  const lipRight = push(1.38, hingeY + 0.42, hingeZ + 1.02, "laptop");
  const lipBackL = push(-1.16, hingeY + 0.09, hingeZ, "laptop");
  const lipBackR = push(1.16, hingeY + 0.09, hingeZ, "laptop");
  link(lipLeft, lipRight, "laptop");
  link(lipBackL, lipLeft, "laptop");
  link(lipBackR, lipRight, "laptop");

  // Subtle horizontal keyboard row traces
  for (const rowT of [0.22, 0.42, 0.62]) {
    const ly = lerp(hingeY + 0.02, hingeY + 0.34, rowT);
    const lz = lerp(hingeZ, hingeZ + 1.02, rowT);
    const hw = lerp(1.02, 1.18, rowT);
    sampleSegment({ x: -hw, y: ly, z: lz }, { x: hw, y: ly, z: lz }, 7, "laptop");
  }

  // Trackpad outline
  const tp: [Vec3, Vec3, Vec3, Vec3] = [
    { x: -0.34, y: hingeY + 0.25, z: hingeZ + 0.72 },
    { x: 0.34, y: hingeY + 0.25, z: hingeZ + 0.72 },
    { x: 0.38, y: hingeY + 0.32, z: hingeZ + 0.94 },
    { x: -0.38, y: hingeY + 0.32, z: hingeZ + 0.94 },
  ];
  sampleRect(tp, 3, "laptop");

  // 3. Bold Floating 3D `</>` Code Emblem (pops forward off the screen!)
  const codeZ = 0.28;
  // '<' bracket
  sampleSegment(transformLid(-0.34, -0.32, codeZ), transformLid(-0.72, -0.06, codeZ), 6, "code");
  sampleSegment(transformLid(-0.72, -0.06, codeZ), transformLid(-0.34, 0.20, codeZ), 6, "code");
  // '/' slash
  sampleSegment(transformLid(-0.14, 0.28, codeZ + 0.04), transformLid(0.14, -0.40, codeZ + 0.04), 8, "code");
  // '>' bracket
  sampleSegment(transformLid(0.34, -0.32, codeZ), transformLid(0.72, -0.06, codeZ), 6, "code");
  sampleSegment(transformLid(0.72, -0.06, codeZ), transformLid(0.34, 0.20, codeZ), 6, "code");

  // Soft depth halo ring framing the laptop
  const rSegs = 24;
  const rIds: number[] = [];
  for (let i = 0; i < rSegs; i++) {
    const a = (i / rSegs) * Math.PI * 2;
    rIds.push(push(Math.cos(a) * 1.48, Math.sin(a) * 0.92 - 0.04, -0.32, "ring"));
  }
  for (let i = 0; i < rSegs; i++) {
    if (i % 6 === 0) continue;
    link(rIds[i], rIds[(i + 1) % rSegs], "ring");
  }

  return { points, edges };
}

/**
 * Scroll-Driven 3D Particle Morph: RoboFace <-> 3D Laptop + </> Code Emblem
 * - Morphs seamlessly as you scroll from #home to #work (and reverses cleanly scrolling back up!).
 * - Fixed viewport canvas keeps memory tiny and GPU fast; pauses automatically when both
 *   Home & Work header anchors scroll out of view.
 * - Keeps full-section load gather, cursor tracking, natural blinking, dual-theme palette,
 *   and prefers-reduced-motion static fallback.
 */
export function RoboFace({ anchorRef, targetAnchorRef, controlRef }: RoboFaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = usePortfolio();
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const redrawRef = useRef<(() => void) | null>(null);
  const replayGatherRef = useRef<(() => void) | null>(null);

  useImperativeHandle(
    controlRef,
    () => ({
      replayGather: () => replayGatherRef.current?.(),
    }),
    []
  );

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
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let disposed = false;
    let rafId = 0;

    let nodes: RoboNode[] = [];
    let roboEdges: EdgeItem[] = [];
    let laptopEdges: EdgeItem[] = [];

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = 1;

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let lastMoveTime = performance.now();
    let gatherStartTime = performance.now();
    let nextBlinkAt = performance.now() + 2600 + Math.random() * 2000;
    let blinkStart = -9999;
    let morphSmooth = 0;

    const randomStart = () => {
      if (Math.random() < 0.5) {
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) return { x: Math.random() * vw, y: -24 + Math.random() * (vh * 0.14) };
        if (edge === 1) return { x: Math.random() * vw, y: vh * 0.86 + Math.random() * (vh * 0.16) };
        if (edge === 2) return { x: -24 + Math.random() * (vw * 0.16), y: Math.random() * vh };
        return { x: vw * 0.86 + Math.random() * (vw * 0.16), y: Math.random() * vh };
      }
      return { x: Math.random() * vw, y: Math.random() * vh };
    };

    const buildGeometry = () => {
      vw = Math.max(320, window.innerWidth);
      vh = Math.max(400, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const laptop = buildLaptopTarget();
      const nextNodes: RoboNode[] = [];
      const nextRoboEdges: EdgeItem[] = [];

      const addNode = (
        x: number,
        y: number,
        z: number,
        kind: RoboKind,
        headWeight = 1,
        size = 2.0
      ): number => {
        const st = randomStart();
        const idx = nextNodes.length;
        const tPt = laptop.points[idx % laptop.points.length];
        const gatherDelay =
          kind === "eye" || kind === "visor"
            ? 0.08 + Math.random() * 0.32
            : kind === "hull"
              ? 0.18 + Math.random() * 0.52
              : 0.30 + Math.random() * 0.65;

        nextNodes.push({
          x,
          y,
          z,
          headWeight,
          kind,
          size,
          tx: tPt.x,
          ty: tPt.y,
          tz: tPt.z,
          targetKind: tPt.kind,
          startX: st.x,
          startY: st.y,
          burstAngle: Math.random() * Math.PI * 2,
          burstTilt: (Math.random() - 0.5) * 1.4,
          burstRadius: 0.85 + Math.random() * 1.35,
          swirlSign: idx % 2 === 0 ? 1 : -1,
          gatherDelay,
        });
        return idx;
      };

      const connect = (a: number, b: number, kind: RoboKind) => {
        nextRoboEdges.push({ a, b, kind });
      };

      // 1. Sculpted Cranium, Face Mask & Jawline
      const rings: { y: number; rx: number; rz: number; frontPush: number; jawPinch: number }[] = [
        { y: -1.04, rx: 0.22, rz: 0.24, frontPush: 0.02, jawPinch: 0 },
        { y: -0.90, rx: 0.58, rz: 0.64, frontPush: 0.05, jawPinch: 0 },
        { y: -0.62, rx: 0.80, rz: 0.86, frontPush: 0.09, jawPinch: 0 },
        { y: -0.32, rx: 0.86, rz: 0.90, frontPush: 0.11, jawPinch: 0 },
        { y: -0.02, rx: 0.84, rz: 0.88, frontPush: 0.08, jawPinch: 0.04 },
        { y: 0.28, rx: 0.77, rz: 0.83, frontPush: 0.12, jawPinch: 0.12 },
        { y: 0.56, rx: 0.62, rz: 0.72, frontPush: 0.14, jawPinch: 0.22 },
        { y: 0.80, rx: 0.36, rz: 0.48, frontPush: 0.16, jawPinch: 0.28 },
        { y: 0.90, rx: 0.16, rz: 0.26, frontPush: 0.08, jawPinch: 0.20 },
      ];
      const segs = 16;
      const ringIds: number[][] = [];
      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r];
        const row: number[] = [];
        for (let s = 0; s < segs; s++) {
          const theta = (s / segs) * Math.PI * 2;
          const sinT = Math.sin(theta);
          const cosT = Math.cos(theta);
          const isFront = cosT > 0;
          const frontScale = isFront ? 1 - ring.jawPinch * Math.pow(sinT, 2) * 0.25 : 1;
          const kind: RoboKind = r === 3 || r === 4 ? "visor" : "hull";
          row.push(
            addNode(
              sinT * ring.rx * frontScale,
              ring.y,
              cosT * ring.rz + (isFront ? ring.frontPush * Math.pow(cosT, 2) : 0),
              kind,
              1,
              kind === "visor" ? 2.1 : 1.75
            )
          );
        }
        ringIds.push(row);
      }
      for (let r = 0; r < ringIds.length; r++) {
        for (let s = 0; s < segs; s++) {
          connect(ringIds[r][s], ringIds[r][(s + 1) % segs], r === 3 || r === 4 ? "visor" : "hull");
          if (r < ringIds.length - 1) connect(ringIds[r][s], ringIds[r + 1][s], "hull");
        }
      }

      // Center crest ridge
      const crestIds = [
        { x: 0, y: -1.04, z: 0.26 },
        { x: 0, y: -0.62, z: 0.96 },
        { x: 0, y: -0.32, z: 1.04 },
        { x: 0, y: -0.02, z: 1.02 },
        { x: 0, y: 0.24, z: 1.07 },
        { x: 0, y: 0.56, z: 0.89 },
        { x: 0, y: 0.86, z: 0.56 },
      ].map((p) => addNode(p.x, p.y, p.z, "visor", 1, 2.2));
      for (let i = 0; i < crestIds.length - 1; i++) connect(crestIds[i], crestIds[i + 1], "visor");

      // 2. Front Visor Frame
      const visorTop = [
        { x: -0.78, y: -0.22, z: 0.42 },
        { x: -0.56, y: -0.28, z: 0.82 },
        { x: -0.20, y: -0.24, z: 1.02 },
        { x: 0.0, y: -0.20, z: 1.06 },
        { x: 0.20, y: -0.24, z: 1.02 },
        { x: 0.56, y: -0.28, z: 0.82 },
        { x: 0.78, y: -0.22, z: 0.42 },
      ].map((p) => addNode(p.x, p.y, p.z, "visor", 1, 2.25));
      const visorBot = [
        { x: -0.74, y: 0.09, z: 0.44 },
        { x: -0.52, y: 0.14, z: 0.83 },
        { x: -0.18, y: 0.11, z: 1.01 },
        { x: 0.0, y: 0.06, z: 1.04 },
        { x: 0.18, y: 0.11, z: 1.01 },
        { x: 0.52, y: 0.14, z: 0.83 },
        { x: 0.74, y: 0.09, z: 0.44 },
      ].map((p) => addNode(p.x, p.y, p.z, "visor", 1, 2.25));
      for (let i = 0; i < visorTop.length; i++) {
        connect(visorTop[i], visorBot[i], "visor");
        if (i < visorTop.length - 1) {
          connect(visorTop[i], visorTop[i + 1], "visor");
          connect(visorBot[i], visorBot[i + 1], "visor");
        }
      }

      // 3. Dual 3D Eye Rings
      for (const side of [-1, 1]) {
        const cx = side * 0.34;
        const cy = -0.07;
        const cz = 0.96;
        const outer: number[] = [];
        const inner: number[] = [];
        for (let s = 0; s < 12; s++) {
          const a = (s / 12) * Math.PI * 2;
          outer.push(addNode(cx + Math.cos(a) * 0.155, cy + Math.sin(a) * 0.115, cz, "eye", 1, 2.1));
          inner.push(addNode(cx + Math.cos(a) * 0.09, cy + Math.sin(a) * 0.072, cz + 0.04, "eye", 1, 1.9));
        }
        for (let s = 0; s < 12; s++) {
          const ns = (s + 1) % 12;
          connect(outer[s], outer[ns], "eye");
          connect(inner[s], inner[ns], "eye");
          if (s % 3 === 0) connect(outer[s], inner[s], "eye");
        }
      }

      // 4. Mouth vents
      for (const row of [
        { y: 0.42, w: 0.24, z: 0.93 },
        { y: 0.50, w: 0.18, z: 0.88 },
      ]) {
        const l = addNode(-row.w, row.y, row.z - 0.04, "visor", 1, 1.9);
        const m = addNode(0, row.y, row.z + 0.02, "visor", 1, 1.9);
        const r = addNode(row.w, row.y, row.z - 0.04, "visor", 1, 1.9);
        connect(l, m, "visor");
        connect(m, r, "visor");
      }

      // 5. Ear Pods
      for (const side of [-1, 1]) {
        const innerR: number[] = [];
        const outerR: number[] = [];
        for (let s = 0; s < 12; s++) {
          const a = (s / 12) * Math.PI * 2;
          innerR.push(addNode(side * 0.88, -0.04 + Math.sin(a) * 0.28, Math.cos(a) * 0.28, "ear", 1, 1.85));
          outerR.push(addNode(side * 1.05, -0.04 + Math.sin(a) * 0.18, Math.cos(a) * 0.18, "ear", 1, 2.0));
        }
        for (let s = 0; s < 12; s++) {
          const ns = (s + 1) % 12;
          connect(innerR[s], innerR[ns], "ear");
          connect(outerR[s], outerR[ns], "ear");
          if (s % 2 === 0) connect(innerR[s], outerR[s], "ear");
        }
      }

      // 6. Neck Gimbal & Collar
      const collarIds: number[][] = [];
      for (const cr of [
        { y: 0.94, rx: 0.34, rz: 0.34, hw: 0.55 },
        { y: 1.14, rx: 0.44, rz: 0.42, hw: 0.22 },
        { y: 1.32, rx: 0.82, rz: 0.56, hw: 0.08 },
        { y: 1.46, rx: 1.18, rz: 0.68, hw: 0.04 },
      ]) {
        const row: number[] = [];
        for (let s = 0; s < 14; s++) {
          const theta = (s / 14) * Math.PI * 2;
          row.push(addNode(Math.sin(theta) * cr.rx, cr.y, Math.cos(theta) * cr.rz, "collar", cr.hw, 1.75));
        }
        collarIds.push(row);
      }
      for (let r = 0; r < collarIds.length; r++) {
        for (let s = 0; s < 14; s++) {
          connect(collarIds[r][s], collarIds[r][(s + 1) % 14], "collar");
          if (r < collarIds.length - 1) connect(collarIds[r][s], collarIds[r + 1][s], "collar");
        }
      }

      // 7. Outer Floating Telemetry Halo
      const haloRow: number[] = [];
      for (let s = 0; s < 28; s++) {
        const theta = (s / 28) * Math.PI * 2;
        haloRow.push(
          addNode(Math.cos(theta) * 1.36, -0.06 + Math.sin(theta) * 0.14, Math.sin(theta) * 1.36, "halo", 0.35, 1.6)
        );
      }
      for (let s = 0; s < 28; s++) {
        if (s % 7 === 0) continue;
        connect(haloRow[s], haloRow[(s + 1) % 28], "halo");
      }

      // Assign exact 1-to-1 target coords to laptop edges (ensure every node maps cleanly)
      // Since nextNodes.length >= laptop.points.length, every laptop.edge index maps 1:1 to node indices [0..laptop.points.length-1]!
      for (let i = 0; i < laptop.points.length && i < nextNodes.length; i++) {
        nextNodes[i].tx = laptop.points[i].x;
        nextNodes[i].ty = laptop.points[i].y;
        nextNodes[i].tz = laptop.points[i].z;
        nextNodes[i].targetKind = laptop.points[i].kind;
      }

      nodes = nextNodes;
      roboEdges = nextRoboEdges;
      laptopEdges = laptop.edges.filter((e) => e.a < nextNodes.length && e.b < nextNodes.length);

      if (reducedMotion) {
        drawFrame(4, 0, 0, 0, performance.now());
      }
    };

    const getScrollMorphMetrics = () => {
      const homeRect = anchorRef?.current?.getBoundingClientRect();
      const workRect = targetAnchorRef?.current?.getBoundingClientRect();

      const homeX = homeRect ? homeRect.left + homeRect.width * 0.5 : vw * 0.72;
      const homeY = homeRect ? homeRect.top + homeRect.height * 0.48 : vh * 0.5;
      const homeUnit = homeRect ? Math.min(homeRect.width, homeRect.height) * 0.34 : Math.min(vw, vh) * 0.22;

      const workX = workRect ? workRect.left + workRect.width * 0.5 : vw * 0.78;
      const workY = workRect ? workRect.top + workRect.height * 0.5 : vh * 0.25;
      const workUnit = workRect ? Math.min(workRect.width, workRect.height) * 0.42 : 76;

      // Scroll morph progress:
      // 0 = Home settled in viewport; 1 = Work header settled into upper/mid viewport
      let rawMorph = 0;
      if (!reducedMotion && workRect && homeRect) {
        const startY = vh * 0.92; // morph begins gently as Work enters from bottom
        const endY = vh * 0.30;   // finishes cleanly into Laptop </> right beside Work heading
        rawMorph = clamp((startY - workRect.top) / Math.max(120, startY - endY), 0, 1);
      }

      // Fade out smoothly once scrolled completely past the Work header so cards stay serene
      let visibility = 1;
      if (workRect && !reducedMotion) {
        visibility = clamp((workRect.bottom + 140) / 220, 0, 1);
      } else if (reducedMotion && homeRect) {
        visibility = homeRect.bottom > -20 ? 1 : 0;
      }

      return { homeX, homeY, homeUnit, workX, workY, workUnit, rawMorph, visibility };
    };

    const drawFrame = (
      elapsedSec: number,
      yawRad: number,
      pitchRad: number,
      morphT: number,
      now: number
    ) => {
      ctx.clearRect(0, 0, vw, vh);
      if (nodes.length === 0) return;

      const { homeX, homeY, homeUnit, workX, workY, workUnit, visibility } = getScrollMorphMetrics();
      if (visibility <= 0.01) return;

      const isLight = themeRef.current === "light";
      const hullRgb = isLight ? [201, 24, 43] : [229, 184, 105];
      const visorRgb = isLight ? [23, 20, 18] : [251, 245, 238];
      const eyeRgb = isLight ? [201, 24, 43] : [229, 184, 105];
      const coreRgb = isLight ? [176, 131, 54] : [201, 24, 43];

      const easedMorph = easeInOutCubic(morphT);
      const centerX = lerp(homeX, workX, easedMorph);
      const centerY = lerp(homeY, workY, easedMorph);
      const unit = lerp(homeUnit, workUnit, easedMorph);
      const perspective = unit * 4.4;
      const pivotY = lerp(homeUnit * 0.85, 0, easedMorph);

      // Explosion / swirl envelope peaking cleanly at mid-scroll (morph = 0.5)
      const burstEnv = Math.sin(morphT * Math.PI);

      // Natural blink timer on RoboFace
      if (!reducedMotion && now >= nextBlinkAt) {
        blinkStart = now;
        nextBlinkAt = now + 3200 + Math.random() * 2800;
      }
      const blinkAge = (now - blinkStart) / 180;
      const blinkFactor =
        !reducedMotion && blinkAge >= 0 && blinkAge < 1
          ? Math.abs(Math.cos(blinkAge * Math.PI))
          : 1;

      const pxArr = new Float32Array(nodes.length);
      const pyArr = new Float32Array(nodes.length);
      const pzArr = new Float32Array(nodes.length);
      const gatherArr = new Float32Array(nodes.length);

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const gRaw = reducedMotion ? 1 : clamp((elapsedSec - n.gatherDelay) / 1.55, 0, 1);
        const gp = reducedMotion ? 1 : easeOutQuint(easeInOutCubic(gRaw));
        gatherArr[i] = gp;

        // 1. Source point on 3D RoboFace
        let src: Vec3 = { x: n.x * homeUnit, y: n.y * homeUnit, z: n.z * homeUnit };
        if (n.kind === "halo") {
          src = rotateY(src, elapsedSec * 0.22);
          src = rotateX(src, 0.22);
        }
        const hw = n.headWeight;
        const srcRot = rotateX(
          rotateY({ x: src.x, y: src.y - homeUnit * 0.85, z: src.z }, yawRad * hw),
          pitchRad * hw
        );
        const srcFinal: Vec3 = {
          x: srcRot.x,
          y: srcRot.y + homeUnit * 0.85,
          z: srcRot.z,
        };

        // 2. Target point on 3D Laptop + </> Code Emblem
        let dst: Vec3 = { x: n.tx * workUnit, y: n.ty * workUnit, z: n.tz * workUnit };
        if (n.targetKind === "ring") {
          dst = rotateY(dst, -elapsedSec * 0.28);
        }
        const dstRot = rotateX(rotateY(dst, yawRad * 0.72), pitchRad * 0.55);

        // 3. Interpolate source -> target + mid-scroll 3D vortex burst!
        let lx = lerp(srcFinal.x, dstRot.x, easedMorph);
        let ly = lerp(srcFinal.y, dstRot.y, easedMorph);
        let lz = lerp(srcFinal.z, dstRot.z, easedMorph);

        if (burstEnv > 0.005) {
          const swirlAngle = burstEnv * 1.45 * n.swirlSign;
          const burstDist = burstEnv * Math.min(vw, vh) * 0.16 * n.burstRadius;
          const bx = Math.cos(n.burstAngle + swirlAngle) * burstDist;
          const by = Math.sin(n.burstAngle + swirlAngle) * burstDist * 0.72;
          const bz = Math.sin(n.burstTilt + swirlAngle) * burstDist * 0.65;
          lx += bx;
          ly += by;
          lz += bz;
        }

        const scale = perspective / Math.max(80, perspective - (lz - lerp(homeUnit * 0.85, 0, easedMorph) + pivotY));
        const targetX = centerX + lx * scale;
        const targetY = centerY + ly * scale;

        // Apply initial full-section load gather-in
        const remaining = 1 - gp;
        const dx = n.startX - targetX;
        const dy = n.startY - targetY;
        const arc = Math.sin(remaining * Math.PI) * 0.24 * n.swirlSign;
        const drift = remaining * 9;

        pxArr[i] = targetX + dx * remaining - dy * arc + Math.sin(elapsedSec * 2 + i * 0.2) * drift;
        pyArr[i] = targetY + dy * remaining + dx * arc + Math.cos(elapsedSec * 1.8 + i * 0.2) * drift;
        pzArr[i] = lz;
      }

      const zMin = -unit * 1.35;
      const zSpan = unit * 2.7;

      // Helper to render either RoboFace or Laptop </> wireframe edges smoothly
      const drawEdgeSet = (edgeList: EdgeItem[], edgeOpacity: number) => {
        if (edgeOpacity <= 0.02) return;
        for (let i = 0; i < edgeList.length; i++) {
          const e = edgeList[i];
          const ga = Math.min(gatherArr[e.a], gatherArr[e.b]);
          if (ga < 0.24) continue;
          const reveal = clamp((ga - 0.24) / 0.76, 0, 1);

          const avgZ = (pzArr[e.a] + pzArr[e.b]) * 0.5;
          const zNorm = clamp((avgZ - zMin) / zSpan, 0, 1);
          const depthAlpha = 0.16 + zNorm * 0.84;

          let rgb = hullRgb;
          let baseA = 0.36;
          let lw = 0.75;

          if (e.kind === "visor" || e.kind === "code") {
            rgb = e.kind === "code" ? visorRgb : visorRgb;
            baseA = e.kind === "code" ? 0.96 : isLight ? 0.62 : 0.72;
            lw = e.kind === "code" ? 1.9 : 1.25;
          } else if (e.kind === "eye") {
            rgb = eyeRgb;
            baseA = 0.88;
            lw = 1.2;
          } else if (e.kind === "laptop") {
            rgb = hullRgb;
            baseA = isLight ? 0.65 : 0.62;
            lw = 1.1;
          } else if (e.kind === "ear") {
            rgb = hullRgb;
            baseA = 0.55;
            lw = 0.95;
          } else if (e.kind === "collar") {
            rgb = hullRgb;
            baseA = 0.32;
            lw = 0.8;
          } else if (e.kind === "halo" || e.kind === "ring") {
            rgb = coreRgb;
            baseA = 0.44;
            lw = 0.9;
          }

          const alpha = clamp(baseA * depthAlpha * reveal * edgeOpacity * visibility, 0.03, 0.98);
          ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = lw * (0.72 + zNorm * 0.42);
          ctx.beginPath();
          ctx.moveTo(pxArr[e.a], pyArr[e.a]);
          ctx.lineTo(pxArr[e.b], pyArr[e.b]);
          ctx.stroke();
        }
      };

      // Fade RoboFace edges out cleanly as it breaks apart (0..0.38)
      const roboEdgeOpacity = clamp(1 - morphT / 0.36, 0, 1);
      // Stitch Laptop + </> edges cleanly as dots regroup (0.60..1.0)
      const laptopEdgeOpacity = clamp((morphT - 0.58) / 0.38, 0, 1);

      drawEdgeSet(roboEdges, roboEdgeOpacity);
      drawEdgeSet(laptopEdges, laptopEdgeOpacity);

      // Draw particles (always visible — brighter sparkling dots during the mid-scroll morph!)
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const gp = gatherArr[i];
        const zNorm = clamp((pzArr[i] - zMin) / zSpan, 0, 1);

        const isMorphTargetCode = morphT > 0.5 && n.targetKind === "code";
        let rgb = hullRgb;
        if (isMorphTargetCode || (morphT <= 0.5 && n.kind === "visor")) rgb = visorRgb;
        else if (morphT <= 0.5 && n.kind === "eye") rgb = eyeRgb;
        else if (n.kind === "halo" || (morphT > 0.5 && n.targetKind === "ring")) rgb = coreRgb;

        const r =
          n.size *
          (0.68 + zNorm * 0.6) *
          (1.25 - 0.25 * gp) *
          (1 + burstEnv * 0.26) *
          (morphT > 0.65 && n.targetKind === "code" ? 1.15 : 1);
        const alpha = clamp(
          (0.24 + zNorm * 0.76) * (0.48 + 0.52 * gp) * (0.9 + burstEnv * 0.25) * visibility,
          0.08,
          1
        );

        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pxArr[i], pyArr[i], r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw glowing tracking pupils on RoboFace (fading cleanly out during morph!)
      const eyeFade = roboEdgeOpacity * (reducedMotion ? 1 : clamp((elapsedSec - 0.85) / 0.7, 0, 1));
      if (eyeFade > 0.04) {
        const lookX = pointerCurrent.x * 0.055;
        const lookY = pointerCurrent.y * 0.032;
        const hPersp = homeUnit * 4.4;
        const hPivotY = homeUnit * 0.85;

        for (const side of [-1, 1]) {
          const eyeLocal = rotateX(
            rotateY(
              {
                x: side * 0.34 * homeUnit + lookX * homeUnit,
                y: -0.07 * homeUnit - hPivotY + lookY * homeUnit,
                z: 1.0 * homeUnit,
              },
              yawRad
            ),
            pitchRad
          );
          const scale = hPersp / Math.max(80, hPersp - eyeLocal.z);
          const ex = homeX + eyeLocal.x * scale;
          const ey = homeY + (eyeLocal.y + hPivotY) * scale;
          const rx = homeUnit * 0.068 * scale;
          const ry = homeUnit * 0.068 * scale * Math.max(0.08, blinkFactor);

          const glow = ctx.createRadialGradient(ex, ey, 1, ex, ey, rx * 2.8);
          glow.addColorStop(0, `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, ${(0.55 * eyeFade).toFixed(3)})`);
          glow.addColorStop(1, `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, 0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(ex, ey, rx * 2.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(${visorRgb[0]}, ${visorRgb[1]}, ${visorRgb[2]}, ${(0.95 * eyeFade).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(ex, ey, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(${eyeRgb[0]}, ${eyeRgb[1]}, ${eyeRgb[2]}, ${(0.95 * eyeFade).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(ex, ey, rx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    const startLoop = () => {
      if (reducedMotion || rafId !== 0) return;

      const MAX_YAW = (24 * Math.PI) / 180;
      const MAX_PITCH = (14 * Math.PI) / 180;

      const tick = (now: number) => {
        if (disposed) {
          rafId = 0;
          return;
        }

        const { rawMorph, visibility } = getScrollMorphMetrics();
        morphSmooth += (rawMorph - morphSmooth) * 0.14;

        const elapsedSec = (now - gatherStartTime) / 1000;
        const idleSec = (now - lastMoveTime) / 1000;
        const swayBlend = clamp((idleSec - 1.2) / 1.4, 0, 1);

        const idleX = Math.sin(elapsedSec * 0.8) * 0.45 * swayBlend;
        const idleY = Math.sin(elapsedSec * 0.55) * 0.25 * swayBlend;

        const targetX = pointerTarget.x * (1 - swayBlend) + idleX;
        const targetY = pointerTarget.y * (1 - swayBlend) + idleY;

        pointerCurrent.x += (targetX - pointerCurrent.x) * 0.085;
        pointerCurrent.y += (targetY - pointerCurrent.y) * 0.085;

        if (visibility > 0.01) {
          drawFrame(
            elapsedSec,
            pointerCurrent.x * MAX_YAW,
            -pointerCurrent.y * MAX_PITCH,
            morphSmooth,
            now
          );
        } else {
          ctx.clearRect(0, 0, vw, vh);
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      lastMoveTime = performance.now();
      pointerTarget.x = clamp((e.clientX - vw * 0.5) / (vw * 0.48), -1, 1);
      pointerTarget.y = clamp((e.clientY - vh * 0.48) / (vh * 0.48), -1, 1);
    };

    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    const onResize = () => {
      buildGeometry();
      if (reducedMotion) drawFrame(4, 0, 0, 0, performance.now());
    };

    const onScrollStatic = () => {
      if (reducedMotion) {
        drawFrame(4, 0, 0, 0, performance.now());
      }
    };

    buildGeometry();
    gatherStartTime = performance.now();
    if (reducedMotion) drawFrame(4, 0, 0, 0, performance.now());
    else startLoop();

    redrawRef.current = () => {
      drawFrame(
        reducedMotion ? 4 : (performance.now() - gatherStartTime) / 1000,
        0,
        0,
        reducedMotion ? 0 : morphSmooth,
        performance.now()
      );
    };

    replayGatherRef.current = () => {
      if (reducedMotion) return;
      for (let i = 0; i < nodes.length; i++) {
        const st = randomStart();
        nodes[i].startX = st.x;
        nodes[i].startY = st.y;
      }
      gatherStartTime = performance.now();
      if (rafId === 0) startLoop();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScrollStatic, { passive: true });

    return () => {
      disposed = true;
      redrawRef.current = null;
      replayGatherRef.current = null;
      stopLoop();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScrollStatic);
    };
  }, [reducedMotion, anchorRef, targetAnchorRef]);

  useEffect(() => {
    if (reducedMotion) {
      redrawRef.current?.();
    }
  }, [theme, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Interactive 3D wireframe robot face that morphs into a laptop code emblem on scroll"
      className="pointer-events-none fixed inset-0 z-[1] h-full w-full"
    />
  );
}
