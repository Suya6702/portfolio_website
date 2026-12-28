import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react";
import { usePortfolio } from "../../context/PortfolioContext";

interface DotNode {
  bx: number;
  by: number;
  bz: number;
  // Approximate 3D surface normal for dynamic specular / rim lighting
  nnx: number;
  nny: number;
  nnz: number;
  headWeight: number;
  startX: number;
  startY: number;
  swirlSign: number;
  gatherDelay: number;
  // Real photo RGB color sampled from /portrait.png
  r: number;
  g: number;
  b: number;
  lum: number;
  photoAlpha: number;
  baseIntensity: number;
  edgeStrength: number;
  size: number;
  isContour: boolean;
  isFace: boolean;
  isBackRim: boolean;
}

interface EdgeLink {
  a: number;
  b: number;
  distNorm: number;
  isContourEdge: boolean;
  isBackRim: boolean;
}

export interface PortraitParticlesHandle {
  replayGather: () => void;
}

interface PortraitParticlesProps {
  anchorRef?: RefObject<HTMLDivElement | null>;
  controlRef?: RefObject<PortraitParticlesHandle | null>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Computes a sculpted 3D facial & torso depth map (in px relative to drawW)
 * calibrated to public/portrait.png (705x920):
 * - True cylindrical head volume curving back steeply at cheeks, temples & ears
 * - Recessed eye sockets with glasses frame floating distinctly forward
 * - Sculpted brow ridge, protruding nose bridge & tip, rounded cheekbones & chin
 * - Cylindrical neck receding beneath chin
 * - Barrel-curved shoulders & chest
 */
function sampleDepthAt(
  nx: number,
  ny: number,
  drawW: number,
  isGlassesEdge: boolean
): { z: number; headWeight: number } {
  // Smooth neck blend: full 3D head above ny=0.41, anchored shoulders below ny=0.58
  const headWeight = 1 - smoothstep(0.41, 0.58, ny);

  // Head cylindrical / ellipsoidal profile (centered on face x=0.49, y=0.25)
  const hdx = (nx - 0.49) / 0.21;
  const hdy = (ny - 0.25) / 0.23;
  const r2 = hdx * hdx + hdy * hdy;
  const headSphere = r2 < 1.0 ? Math.sqrt(1.0 - r2) : 0;
  // Pull ears (|hdx| > 0.85, eye-to-nose height) back behind the cheek curve
  const earRecess =
    smoothstep(0.76, 1.05, Math.abs(hdx)) *
    Math.exp(-((ny - 0.29) ** 2) / 0.008) *
    -0.22;

  // Anatomical facial reliefs (normalized Gaussian bumps & hollows)
  const browRidge =
    Math.exp(-((nx - 0.49) ** 2) / 0.014 - ((ny - 0.215) ** 2) / 0.0018) * 0.11;
  const leftEyeSocket =
    Math.exp(-((nx - 0.415) ** 2) / 0.0022 - ((ny - 0.265) ** 2) / 0.0016) * -0.10;
  const rightEyeSocket =
    Math.exp(-((nx - 0.565) ** 2) / 0.0022 - ((ny - 0.265) ** 2) / 0.0016) * -0.10;
  const noseBridge =
    Math.exp(-((nx - 0.49) ** 2) / 0.0018 - ((ny - 0.29) ** 2) / 0.0042) * 0.20;
  const noseTip =
    Math.exp(-((nx - 0.49) ** 2) / 0.0013 - ((ny - 0.33) ** 2) / 0.0016) * 0.16;
  const leftCheek =
    Math.exp(-((nx - 0.40) ** 2) / 0.0045 - ((ny - 0.325) ** 2) / 0.0032) * 0.08;
  const rightCheek =
    Math.exp(-((nx - 0.58) ** 2) / 0.0045 - ((ny - 0.325) ** 2) / 0.0032) * 0.08;
  const mouthChin =
    Math.exp(-((nx - 0.49) ** 2) / 0.0075 - ((ny - 0.405) ** 2) / 0.0038) * 0.13;
  const hairVolume =
    ny < 0.19
      ? Math.exp(-((nx - 0.485) ** 2) / 0.032 - ((ny - 0.11) ** 2) / 0.012) * 0.16
      : 0;
  // Glasses rim sits slightly forward of the eye sockets for unmistakable 3D parallax!
  const glassesPop = isGlassesEdge ? 0.145 : 0;

  // Head depth in local px (strong true 3D volume ~48% of portrait width)
  const headZ =
    (headSphere * 0.46 +
      browRidge +
      leftEyeSocket +
      rightEyeSocket +
      noseBridge +
      noseTip +
      leftCheek +
      rightCheek +
      mouthChin +
      hairVolume +
      earRecess +
      glassesPop) *
    drawW;

  // Recessed cylindrical neck transition (ny ~ 0.45..0.56)
  const neckDip =
    Math.exp(-((ny - 0.48) ** 2) / 0.0035) *
    Math.max(0, 1 - ((nx - 0.49) / 0.16) ** 2) *
    -0.08 *
    drawW;

  // Barrel-curved torso / shoulders / lapels
  const tdx = (nx - 0.5) / 0.52;
  const torsoCylinder = tdx * tdx < 1 ? Math.sqrt(1 - tdx * tdx) : 0;
  const chestForward =
    ny > 0.55 ? smoothstep(0.54, 0.72, ny) * 0.08 * drawW * torsoCylinder : 0;
  const torsoZ = torsoCylinder * 0.21 * drawW + chestForward + neckDip;

  // Shift pivot slightly backward so the head rotates around the neck center, not the nose!
  const z = headWeight * headZ + (1 - headWeight) * torsoZ - drawW * 0.14;
  return { z, headWeight };
}

/**
 * True 3D Sculpted Single-Color Wireframe Portrait Engine
 * - Anatomical 3D depth map (cylindrical head, protruding nose & glasses, recessed eye sockets,
 *   rounded cheekbones & chin, ears set back, barrel-curved shoulders).
 * - Surface-normal directional lighting that rolls dynamically across the face as you move the cursor.
 * - Subtle mirrored back-rim shell dots to sell true 3D volume when tilting/turning.
 * - Single theme accent color: Champagne Gold (#E5B869) Dark / Venetian Ruby (#C9182B) Light.
 * - Full-section scatter-gather from all edges of #home + subtle idle 3D breathing sway.
 */
export function PortraitParticles({ anchorRef, controlRef }: PortraitParticlesProps) {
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
    let isInView = true;
    let loaded = false;

    let dots: DotNode[] = [];
    let edges: EdgeLink[] = [];
    let stageW = 1200;
    let stageH = 760;
    let centerX = 860;
    let centerY = 390;
    let drawW = 360;
    let drawH = 470;
    let dpr = 1;
    let imgAspect = 0.76;

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let lastMoveTime = performance.now();
    let gatherStartTime = performance.now();

    const img = new Image();
    img.src = "/portrait.png";

    const updateAnchorMetrics = () => {
      const stageRect = canvas.getBoundingClientRect();
      stageW = Math.max(320, Math.round(stageRect.width));
      stageH = Math.max(400, Math.round(stageRect.height));

      if (anchorRef?.current) {
        const aRect = anchorRef.current.getBoundingClientRect();
        const boxW = Math.max(220, aRect.width);
        const boxH = Math.max(260, aRect.height);
        centerX = aRect.left - stageRect.left + boxW * 0.5;
        centerY = aRect.top - stageRect.top + boxH * 0.52;

        const maxDrawH = boxH * 0.94;
        const maxDrawW = boxW * 0.92;
        drawW = maxDrawH * imgAspect;
        drawH = maxDrawH;
        if (drawW > maxDrawW) {
          drawW = maxDrawW;
          drawH = drawW / imgAspect;
        }
      } else {
        centerX = stageW * 0.5;
        centerY = stageH * 0.52;
        drawH = stageH * 0.82;
        drawW = drawH * imgAspect;
      }
    };

    const randomStart = () => {
      if (Math.random() < 0.48) {
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) {
          return { x: Math.random() * stageW, y: -24 + Math.random() * (stageH * 0.15) };
        }
        if (edge === 1) {
          return { x: Math.random() * stageW, y: stageH * 0.85 + Math.random() * (stageH * 0.18) };
        }
        if (edge === 2) {
          return { x: -26 + Math.random() * (stageW * 0.18), y: Math.random() * stageH };
        }
        return { x: stageW * 0.85 + Math.random() * (stageW * 0.18), y: Math.random() * stageH };
      }
      return { x: Math.random() * stageW, y: Math.random() * stageH };
    };

    const buildGraph = () => {
      if (!loaded || disposed) return;

      updateAnchorMetrics();
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(stageW * dpr);
      canvas.height = Math.round(stageH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const sampleW = Math.min(196, Math.max(115, Math.round(drawW / 2.4)));
      const sampleH = Math.round(sampleW / imgAspect);
      const off = document.createElement("canvas");
      off.width = sampleW;
      off.height = sampleH;
      const offCtx = off.getContext("2d");
      if (!offCtx) return;

      offCtx.clearRect(0, 0, sampleW, sampleH);
      offCtx.drawImage(img, 0, 0, sampleW, sampleH);
      const imageData = offCtx.getImageData(0, 0, sampleW, sampleH).data;

      const lumBuf = new Float32Array(sampleW * sampleH);
      const alphaBuf = new Uint8Array(sampleW * sampleH);
      for (let idx = 0; idx < sampleW * sampleH; idx++) {
        const p = idx * 4;
        alphaBuf[idx] = imageData[p + 3];
        lumBuf[idx] = 0.299 * imageData[p] + 0.587 * imageData[p + 1] + 0.114 * imageData[p + 2];
      }

      const isMobile = stageW < 640;
      const step = isMobile ? 3 : 2;
      const nextDots: DotNode[] = [];
      const cellSize = isMobile ? 16 : 13;
      const cellMap = new Map<string, number[]>();

      const faceCenterX = 0.49;
      const faceCenterY = 0.26;
      const eps = 0.012;

      for (let y = 1; y < sampleH - 1; y += step) {
        for (let x = 1; x < sampleW - 1; x += step) {
          const idx = y * sampleW + x;
          const a = alphaBuf[idx];
          if (a < 65) continue;

          const nx = x / sampleW;
          const ny = y / sampleH;

          const touchesBg =
            alphaBuf[idx - 1] < 65 ||
            alphaBuf[idx + 1] < 65 ||
            alphaBuf[idx - sampleW] < 65 ||
            alphaBuf[idx + sampleW] < 65 ||
            alphaBuf[idx - 2] < 65 ||
            alphaBuf[idx + 2] < 65;

          const tl = lumBuf[idx - sampleW - 1];
          const tc = lumBuf[idx - sampleW];
          const tr = lumBuf[idx - sampleW + 1];
          const ml = lumBuf[idx - 1];
          const mr = lumBuf[idx + 1];
          const bl = lumBuf[idx + sampleW - 1];
          const bc = lumBuf[idx + sampleW];
          const br = lumBuf[idx + sampleW + 1];

          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const edgeNorm = clamp(Math.hypot(gx, gy) / 210, 0, 1);
          const edgeStrength = Math.max(edgeNorm, touchesBg ? 0.96 : 0);

          const fdx = (nx - faceCenterX) / 0.21;
          const fdy = (ny - faceCenterY) / 0.20;
          const faceDist = Math.hypot(fdx, fdy);
          const isFace = faceDist < 1.1;
          const inEyeBand = ny > 0.20 && ny < 0.34 && Math.abs(nx - faceCenterX) < 0.21;
          const isBeardBand = ny > 0.33 && ny < 0.46 && Math.abs(nx - faceCenterX) < 0.16;
          const isGlassesEdge = inEyeBand && edgeNorm > 0.24 && lumBuf[idx] < 130;

          const isContour =
            touchesBg ||
            edgeNorm > (isFace ? 0.19 : 0.26) ||
            (inEyeBand && edgeNorm > 0.13);

          if (!isContour) {
            const gxIdx = Math.floor(x / step);
            const gyIdx = Math.floor(y / step);
            if (isFace) {
              const keepFaceGrid =
                (gxIdx % 2 === 0 && gyIdx % 2 === 0) ||
                (isBeardBand && lumBuf[idx] < 95 && gxIdx % 2 === 0 && Math.random() > 0.35);
              if (!keepFaceGrid) continue;
            } else {
              const keepBodyGrid = gxIdx % 3 === 0 && gyIdx % 3 === 0;
              if (!keepBodyGrid) continue;
            }
          }

          const { z: bz, headWeight } = sampleDepthAt(nx, ny, drawW, isGlassesEdge);

          // Estimate 3D surface normal via central finite differences on the depth field
          const dzdx =
            (sampleDepthAt(nx + eps, ny, drawW, false).z -
              sampleDepthAt(nx - eps, ny, drawW, false).z) /
            (2 * eps * drawW);
          const dzdy =
            (sampleDepthAt(nx, ny + eps, drawW, false).z -
              sampleDepthAt(nx, ny - eps, drawW, false).z) /
            (2 * eps * drawH);
          const nLen = Math.hypot(-dzdx, -dzdy, 1) || 1;
          const nnx = -dzdx / nLen;
          const nny = -dzdy / nLen;
          const nnz = 1 / nLen;

          const pIdx = idx * 4;
          const pr = imageData[pIdx];
          const pg = imageData[pIdx + 1];
          const pb = imageData[pIdx + 2];
          const lum = lumBuf[idx];
          const lumNorm = lum / 255;
          const faceShading = isFace
            ? 0.62 + lumNorm * 0.28 + (isBeardBand && lumNorm < 0.32 ? 0.14 : 0)
            : 0.48 + lumNorm * 0.30;
          const baseIntensity = clamp(
            isContour ? 0.78 + edgeStrength * 0.22 : faceShading,
            0.35,
            1.0
          );

          const jitterAmt = isContour ? 0.1 : 0.26;
          const bx = (nx - 0.5) * drawW + (Math.random() - 0.5) * jitterAmt;
          const by = (ny - 0.5) * drawH + (Math.random() - 0.5) * jitterAmt;
          const st = randomStart();

          const gatherDelay = isContour
            ? 0.1 + Math.random() * 0.4
            : 0.3 + Math.random() * 0.62;

          const size = isContour
            ? (isMobile ? 1.25 : 1.38) + edgeStrength * 0.72
            : isMobile
              ? 1.05
              : 1.18;

          const nodeIndex = nextDots.length;
          nextDots.push({
            bx,
            by,
            bz,
            nnx,
            nny,
            nnz,
            headWeight,
            startX: st.x,
            startY: st.y,
            swirlSign: nodeIndex % 2 === 0 ? 1 : -1,
            gatherDelay,
            r: pr,
            g: pg,
            b: pb,
            lum,
            photoAlpha: a / 255,
            baseIntensity,
            edgeStrength,
            size,
            isContour,
            isFace,
            isBackRim: false,
          });

          const cx = Math.floor((bx + 2000) / cellSize);
          const cy = Math.floor((by + 2000) / cellSize);
          const key = `${cx},${cy}`;
          const bucket = cellMap.get(key);
          if (bucket) bucket.push(nodeIndex);
          else cellMap.set(key, [nodeIndex]);

          // Add a subtle recessed rear-shell duplicate for silhouette contour points
          // so turning the head reveals genuine 3D head thickness/volume!
          if (touchesBg && ny < 0.54 && Math.random() < 0.48) {
            const backSt = randomStart();
            nextDots.push({
              bx,
              by,
              bz: -drawW * 0.24 - headWeight * drawW * 0.12,
              nnx: -nnx * 0.6,
              nny: nny * 0.3,
              nnz: -0.6,
              headWeight,
              startX: backSt.x,
              startY: backSt.y,
              swirlSign: -1,
              gatherDelay: 0.35 + Math.random() * 0.5,
              r: pr,
              g: pg,
              b: pb,
              lum,
              photoAlpha: a / 255,
              baseIntensity: 0.36,
              edgeStrength: 0.5,
              size: isMobile ? 0.95 : 1.05,
              isContour: false,
              isFace: false,
              isBackRim: true,
            });
          }
        }
      }

      // Connect front contour outlines tightly and surface planes gently
      const nextEdges: EdgeLink[] = [];
      const maxDistContour = isMobile ? 11.5 : 10.5;
      const maxDistSurface = isMobile ? 22 : 20;

      for (let i = 0; i < nextDots.length; i++) {
        const d = nextDots[i];
        if (d.isBackRim) continue;
        const cx = Math.floor((d.bx + 2000) / cellSize);
        const cy = Math.floor((d.by + 2000) / cellSize);
        const maxDist = d.isContour ? maxDistContour : maxDistSurface;
        const maxDistSq = maxDist * maxDist;
        const maxLinks = d.isContour ? 3 : 2;
        const cellSpan = d.isContour ? 1 : 2;

        let linked = 0;
        for (let oy = 0; oy <= cellSpan && linked < maxLinks; oy++) {
          for (let ox = oy === 0 ? 0 : -cellSpan; ox <= cellSpan && linked < maxLinks; ox++) {
            const bucket = cellMap.get(`${cx + ox},${cy + oy}`);
            if (!bucket) continue;
            for (let k = 0; k < bucket.length && linked < maxLinks; k++) {
              const j = bucket[k];
              if (j <= i) continue;
              const e = nextDots[j];
              if (e.isBackRim) continue;
              if (d.isContour && !e.isContour && Math.random() > 0.25) continue;
              const dx = d.bx - e.bx;
              const dy = d.by - e.by;
              const distSq = dx * dx + dy * dy;
              if (distSq > 7 && distSq < maxDistSq) {
                nextEdges.push({
                  a: i,
                  b: j,
                  distNorm: Math.sqrt(distSq) / maxDist,
                  isContourEdge: d.isContour && e.isContour,
                  isBackRim: false,
                });
                linked += 1;
              }
            }
          }
        }
      }

      dots = nextDots;
      edges = nextEdges;

      if (reducedMotion) {
        drawFrame(5, 0, 0);
      }
    };

    const drawFrame = (elapsedSec: number, yawRad: number, pitchRad: number) => {
      ctx.clearRect(0, 0, stageW, stageH);
      if (dots.length === 0) return;

      const isLight = themeRef.current === "light";

      // Stronger perspective sells 3D depth immediately as the head turns!
      const perspective = 520;
      const pivotY = -drawH * 0.02;

      // Dynamic virtual studio key light tracking subtly with cursor direction
      const lx = Math.sin(yawRad * 2.1) * 0.65 + 0.22;
      const ly = -Math.sin(pitchRad * 2.1) * 0.55 - 0.28;
      const lz = 0.78;
      const lLen = Math.hypot(lx, ly, lz) || 1;
      const lightX = lx / lLen;
      const lightY = ly / lLen;
      const lightZ = lz / lLen;

      const pxArr = new Float32Array(dots.length);
      const pyArr = new Float32Array(dots.length);
      const pzArr = new Float32Array(dots.length);
      const gatherArr = new Float32Array(dots.length);
      const lightArr = new Float32Array(dots.length);

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];

        const gRaw = reducedMotion ? 1 : clamp((elapsedSec - d.gatherDelay) / 1.8, 0, 1);
        const gp = reducedMotion ? 1 : easeOutQuint(easeInOutCubic(gRaw));
        gatherArr[i] = gp;

        const w = 0.1 + 0.9 * d.headWeight;
        const yaw = yawRad * w;
        const pitch = pitchRad * w;

        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const cosX = Math.cos(pitch);
        const sinX = Math.sin(pitch);

        const localX = d.bx;
        const localY = d.by - pivotY;
        const localZ = d.bz;

        const rx = localX * cosY + localZ * sinY;
        const rz1 = -localX * sinY + localZ * cosY;
        const ry = localY * cosX - rz1 * sinX;
        const rz2 = localY * sinX + rz1 * cosX;

        // Rotate surface normal for live directional lighting
        const rnx = d.nnx * cosY + d.nnz * sinY;
        const rnz1 = -d.nnx * sinY + d.nnz * cosY;
        const rny = d.nny * cosX - rnz1 * sinX;
        const rnz = d.nny * sinX + rnz1 * cosX;

        const ndl = Math.max(0, rnx * lightX + rny * lightY + rnz * lightZ);
        // Subtle Fresnel rim highlight when surface turns tangential to camera
        const rim = Math.pow(1 - Math.abs(rnz), 2.1) * 0.42;
        lightArr[i] = clamp(0.45 + ndl * 0.72 + rim, 0.25, 1.35);

        const scale = perspective / Math.max(120, perspective - rz2);
        const targetX = centerX + rx * scale;
        const targetY = centerY + (ry + pivotY) * scale;

        const remaining = 1 - gp;
        const dx = d.startX - targetX;
        const dy = d.startY - targetY;
        const arc = Math.sin(remaining * Math.PI) * 0.24 * d.swirlSign;
        const perpX = -dy * arc;
        const perpY = dx * arc;

        const floatAmt = remaining * 9;
        const driftX = Math.sin(elapsedSec * 2.1 + i * 0.13) * floatAmt;
        const driftY = Math.cos(elapsedSec * 1.8 + i * 0.17) * floatAmt;

        pxArr[i] = targetX + dx * remaining + perpX + driftX;
        pyArr[i] = targetY + dy * remaining + perpY + driftY;
        pzArr[i] = rz2;
      }

      // 1. Draw depth-cued wireframe lines in real photo colors
      for (let i = 0; i < edges.length; i++) {
        const link = edges[i];
        const ga = Math.min(gatherArr[link.a], gatherArr[link.b]);
        if (ga < 0.32) continue;
        const lineReveal = clamp((ga - 0.32) / 0.68, 0, 1);

        const da = dots[link.a];
        const db = dots[link.b];
        const avgLum = (da.lum + db.lum) * 0.5;
        let rr = (da.r + db.r) * 0.5;
        let gg = (da.g + db.g) * 0.5;
        let bb = (da.b + db.b) * 0.5;

        if (isLight && avgLum > 188) {
          // Subtle warm tint on white-shirt lines so they remain visible on Silk Ivory (#FBF8F3)
          rr = rr * 0.58 + 28;
          gg = gg * 0.58 + 18;
          bb = bb * 0.58 + 14;
        } else if (!isLight && avgLum < 60) {
          // Gentle lift on ultra-dark blazer edges so 3D lines read on Oxblood (#18090D)
          rr = Math.min(255, rr + 24);
          gg = Math.min(255, gg + 18);
          bb = Math.min(255, bb + 20);
        }

        const avgZ = (pzArr[link.a] + pzArr[link.b]) * 0.5;
        const depthCue = clamp(0.42 + (avgZ + drawW * 0.2) / (drawW * 0.62), 0.22, 1.25);
        const avgLight = (lightArr[link.a] + lightArr[link.b]) * 0.5;

        const baseAlpha = link.isContourEdge ? (isLight ? 0.44 : 0.42) : isLight ? 0.16 : 0.15;
        const alpha = clamp(
          (1 - link.distNorm * 0.55) * baseAlpha * lineReveal * depthCue * avgLight,
          0.02,
          0.85
        );

        ctx.strokeStyle = `rgba(${Math.round(rr)}, ${Math.round(gg)}, ${Math.round(bb)}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (link.isContourEdge ? 0.9 : 0.5) * clamp(depthCue, 0.65, 1.2);
        ctx.beginPath();
        ctx.moveTo(pxArr[link.a], pyArr[link.a]);
        ctx.lineTo(pxArr[link.b], pyArr[link.b]);
        ctx.stroke();
      }

      // 2. Depth-sorted pass in real photo colors (back-rim shell first, then front features)
      const zMin = -drawW * 0.36;
      const zSpan = drawW * 0.78;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          const isBack = d.isBackRim || pzArr[i] < -drawW * 0.02;
          if ((pass === 0) !== isBack) continue;

          const gp = gatherArr[i];
          const zNorm = clamp((pzArr[i] - zMin) / zSpan, 0, 1);
          const depthSize = 0.62 + zNorm * 0.74;
          const depthFade = 0.34 + zNorm * 0.74;

          const radius = d.size * depthSize * (1.28 - 0.28 * gp);
          const alpha = clamp(
            d.photoAlpha *
              d.baseIntensity *
              depthFade *
              lightArr[i] *
              (0.45 + 0.55 * gp) *
              (d.isBackRim ? 0.48 : 1),
            0.06,
            1
          );

          // Apply gentle directional shading multiplier to real photo RGB
          const shade = clamp(0.76 + (lightArr[i] - 0.45) * 0.32, 0.68, 1.15);
          let rr = clamp(Math.round(d.r * shade), 0, 255);
          let gg = clamp(Math.round(d.g * shade), 0, 255);
          let bb = clamp(Math.round(d.b * shade), 0, 255);

          if (isLight && d.lum > 200) {
            // Subtle warm outline & tint in light mode so white shirt stays visible on ivory
            const mix = clamp((d.lum - 200) / 55, 0, 1);
            rr = clamp(Math.round(rr * (1 - 0.16 * mix) - 10 * mix), 0, 255);
            gg = clamp(Math.round(gg * (1 - 0.2 * mix) - 14 * mix), 0, 255);
            bb = clamp(Math.round(bb * (1 - 0.24 * mix) - 18 * mix), 0, 255);

            ctx.fillStyle = `rgba(${rr}, ${gg}, ${bb}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(pxArr[i], pyArr[i], radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `rgba(116, 96, 86, ${(0.34 * mix * alpha).toFixed(3)})`;
            ctx.lineWidth = 0.55;
            ctx.stroke();
          } else {
            if (!isLight && d.lum < 58) {
              rr = Math.min(255, rr + 22);
              gg = Math.min(255, gg + 16);
              bb = Math.min(255, bb + 18);
            }

            ctx.fillStyle = `rgba(${rr}, ${gg}, ${bb}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(pxArr[i], pyArr[i], radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };

    const startLoop = () => {
      if (reducedMotion || rafId !== 0 || !isInView || !loaded) return;

      const MAX_YAW = (18 * Math.PI) / 180; // ~18° sideways
      const MAX_PITCH = (9 * Math.PI) / 180; // ~9° up/down

      const tick = (now: number) => {
        if (disposed || !isInView) {
          rafId = 0;
          return;
        }

        const elapsedSec = (now - gatherStartTime) / 1000;
        const idleSec = (now - lastMoveTime) / 1000;

        // Gentle idle 3D breathing sway after 1.6s of no pointer movement so depth reads instantly
        const swayBlend = clamp((idleSec - 1.4) / 1.5, 0, 1);
        const idleYaw = Math.sin(elapsedSec * 0.85) * 0.42 * swayBlend;
        const idlePitch = Math.sin(elapsedSec * 0.55) * 0.24 * swayBlend;

        const targetX = pointerTarget.x * (1 - swayBlend) + idleYaw;
        const targetY = pointerTarget.y * (1 - swayBlend) + idlePitch;

        pointerCurrent.x += (targetX - pointerCurrent.x) * 0.085;
        pointerCurrent.y += (targetY - pointerCurrent.y) * 0.085;

        const yaw = pointerCurrent.x * MAX_YAW;
        const pitch = -pointerCurrent.y * MAX_PITCH;

        drawFrame(elapsedSec, yaw, pitch);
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
      const vw = Math.max(window.innerWidth, 1);
      const vh = Math.max(window.innerHeight, 1);
      const stageRect = canvas.getBoundingClientRect();
      const originX = stageRect.left + centerX;
      const originY = stageRect.top + centerY - drawH * 0.12;

      pointerTarget.x = clamp((e.clientX - originX) / (vw * 0.48), -1, 1);
      pointerTarget.y = clamp((e.clientY - originY) / (vh * 0.48), -1, 1);
    };

    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        isInView = visible;
        if (visible && !reducedMotion) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    const onResize = () => {
      buildGraph();
      if (reducedMotion && loaded) {
        drawFrame(5, 0, 0);
      }
    };

    img.onload = () => {
      if (disposed) return;
      imgAspect = img.naturalWidth / Math.max(img.naturalHeight, 1);
      loaded = true;
      buildGraph();
      gatherStartTime = performance.now();
      if (reducedMotion) {
        drawFrame(5, 0, 0);
      } else {
        startLoop();
      }
    };

    redrawRef.current = () => {
      if (loaded) {
        drawFrame(reducedMotion ? 5 : (performance.now() - gatherStartTime) / 1000, 0, 0);
      }
    };

    replayGatherRef.current = () => {
      if (!loaded || reducedMotion) return;
      for (let i = 0; i < dots.length; i++) {
        const st = randomStart();
        dots[i].startX = st.x;
        dots[i].startY = st.y;
      }
      gatherStartTime = performance.now();
      if (isInView && rafId === 0) startLoop();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      redrawRef.current = null;
      replayGatherRef.current = null;
      stopLoop();
      observer.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("resize", onResize);
    };
  }, [reducedMotion, anchorRef]);

  useEffect(() => {
    if (reducedMotion) {
      redrawRef.current?.();
    }
  }, [theme, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="3D single-color sculptural wireframe portrait of Suyash Ghunake"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}
