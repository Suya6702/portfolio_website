import { useCallback, useEffect, useRef, useState } from "react";
import { Brain, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { MarkovPredictor, type Move, type PredictionResult } from "../../lib/markovPredictor";
import { usePortfolio } from "../../context/PortfolioContext";

const TOTAL_ROUNDS = 12;

const LANE_INFO: { id: Move; label: string; key: string; col: number }[] = [
  { id: "L", label: "Left", key: "1 / A", col: 0 },
  { id: "C", label: "Center", key: "2 / S", col: 1 },
  { id: "R", label: "Right", key: "3 / D", col: 2 },
];

interface RoundLog {
  round: number;
  player: Move;
  ai: Move;
  aiCorrect: boolean;
  confidence: number;
}

export function PredictorGame() {
  const { theme, highlightGamePulse } = usePortfolio();
  const predictorRef = useRef<MarkovPredictor>(new MarkovPredictor());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [rounds, setRounds] = useState<RoundLog[]>([]);
  const [prediction, setPrediction] = useState<PredictionResult>(() =>
    predictorRef.current.predictNext()
  );
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [lastFlash, setLastFlash] = useState<{
    player: Move;
    ai: Move;
    aiWon: boolean;
    time: number;
  } | null>(null);

  const finished = rounds.length >= TOTAL_ROUNDS;

  const playMove = useCallback(
    (move: Move) => {
      if (rounds.length >= TOTAL_ROUNDS) return;
      const currentPrediction = predictorRef.current.predictNext();
      const aiCorrect = currentPrediction.predictedMove === move;

      predictorRef.current.observe(move);
      const nextPrediction = predictorRef.current.predictNext();

      setRounds((prev) => [
        ...prev,
        {
          round: prev.length + 1,
          player: move,
          ai: currentPrediction.predictedMove,
          aiCorrect,
          confidence: currentPrediction.confidence,
        },
      ]);
      if (aiCorrect) setAiScore((s) => s + 1);
      else setPlayerScore((s) => s + 1);

      setPrediction(nextPrediction);
      setLastFlash({
        player: move,
        ai: currentPrediction.predictedMove,
        aiWon: aiCorrect,
        time: performance.now(),
      });
    },
    [rounds.length]
  );

  const handleReset = useCallback(() => {
    predictorRef.current.reset();
    setRounds([]);
    setPlayerScore(0);
    setAiScore(0);
    setLastFlash(null);
    setPrediction(predictorRef.current.predictNext());
  }, []);

  // Keyboard shortcuts (1/2/3 or A/S/D) when game is visible
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const section = document.getElementById("play");
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const inView = rect.top < window.innerHeight * 0.8 && rect.bottom > 100;
      if (!inView) return;

      const k = e.key.toLowerCase();
      if (k === "1" || k === "a") playMove("L");
      else if (k === "2" || k === "s") playMove("C");
      else if (k === "3" || k === "d") playMove("R");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playMove]);

  // 60fps HTML5 Canvas lane visualizer (exact Dual-Theme colors)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(rect.width, 300);
      const h = 160;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const isDark = theme === "dark";
      const bg = isDark ? "#1F0D12" : "#F4EFE6";
      const laneStroke = isDark ? "rgba(229,184,105,0.16)" : "rgba(23,20,18,0.12)";
      const accent = isDark ? "#E5B869" : "#C9182B";
      const secondary = isDark ? "#C9182B" : "#B08336";
      const ink = isDark ? "#FBF5EE" : "#171412";
      const muted = isDark ? "#9E8681" : "#7A7067";

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const laneW = w / 3;
      const now = performance.now();
      const flashAge = lastFlash ? (now - lastFlash.time) / 700 : 1;

      for (let i = 0; i < 3; i++) {
        const moveId = LANE_INFO[i].id;
        const x = i * laneW;
        const prob = prediction.probabilities[moveId];

        // Live probability fill bar rising from bottom
        const barH = Math.max(8, prob * (h - 24));
        const grad = ctx.createLinearGradient(0, h - barH, 0, h);
        grad.addColorStop(0, isDark ? "rgba(229,184,105,0.28)" : "rgba(201,24,43,0.2)");
        grad.addColorStop(1, isDark ? "rgba(229,184,105,0.04)" : "rgba(201,24,43,0.03)");
        ctx.fillStyle = grad;
        ctx.fillRect(x + 8, h - barH, laneW - 16, barH);

        // Flash outcome ring for recent round
        if (lastFlash && flashAge < 1) {
          const alpha = 1 - flashAge;
          if (lastFlash.player === moveId) {
            ctx.strokeStyle = lastFlash.aiWon
              ? `rgba(201, 24, 43, ${alpha})`
              : isDark
                ? `rgba(74, 222, 128, ${alpha})`
                : `rgba(21, 128, 61, ${alpha})`;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 6, 6, laneW - 12, h - 12);
          }
        }

        // Lane divider
        if (i > 0) {
          ctx.strokeStyle = laneStroke;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, 12);
          ctx.lineTo(x, h - 12);
          ctx.stroke();
        }

        // AI target lock marker on predicted lane
        if (prediction.predictedMove === moveId && !finished) {
          const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x + laneW / 2, 46, 13 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = secondary;
          ctx.beginPath();
          ctx.arc(x + laneW / 2, 46, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Probability label
        ctx.fillStyle = ink;
        ctx.font = '500 13px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(`${Math.round(prob * 100)}%`, x + laneW / 2, h - 22);

        ctx.fillStyle = muted;
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(LANE_INFO[i].label.toUpperCase(), x + laneW / 2, 22);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [theme, prediction, lastFlash, finished]);

  const verdict =
    playerScore > aiScore
      ? "You outsmarted the Markov predictor."
      : aiScore > playerScore
        ? "The model locked onto your habits."
        : "Dead heat between intuition and math.";

  return (
    <section id="play" className="relative scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div
          className={`rounded-[16px] border bg-[var(--surface-card)] p-6 sm:p-8 shadow-[var(--shadow-card)] transition-all duration-300 ${
            highlightGamePulse
              ? "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40"
              : "border-[var(--border-subtle)]"
          }`}
        >
          {/* Header */}
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-tinted)] px-3 py-1">
                <Brain className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span className="type-micro text-[var(--accent-primary)]">
                  30-Second Browser AI Mini-Game · Zero Server Calls
                </span>
              </div>
              <h2 className="type-h2 mt-3 text-[var(--text-primary)]">
                Outsmart the <span className="italic">Predictor</span>
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                Pick Left, Center, or Right across {TOTAL_ROUNDS} rapid rounds. A live client-side
                1st/2nd-order Markov model learns your transition habits in real time and tries to
                block your next move.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start lg:self-end">
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-center">
                <p className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  You
                </p>
                <p className="font-[var(--font-serif)] text-2xl font-semibold text-[var(--status-ok)]">
                  {playerScore}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-center">
                <p className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  AI Model
                </p>
                <p className="font-[var(--font-serif)] text-2xl font-semibold text-[var(--accent-primary)]">
                  {aiScore}
                </p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset game"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Live Confidence Meter */}
          <div className="mt-6 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.72rem]">
              <span className="text-[var(--text-secondary)]">
                AI Prediction Confidence:{" "}
                <strong className="text-[var(--accent-primary)]">
                  {prediction.confidence}%
                </strong>
              </span>
              <span className="text-[var(--text-muted)]">
                Round {Math.min(rounds.length + 1, TOTAL_ROUNDS)} / {TOTAL_ROUNDS} ·{" "}
                {prediction.patternHint}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                style={{ width: `${prediction.confidence}%` }}
              />
            </div>
          </div>

          {/* 60fps HTML5 Canvas Probability Lanes */}
          <div className="mt-5 overflow-hidden rounded-[12px] border border-[var(--border-subtle)]">
            <canvas ref={canvasRef} className="block h-[160px] w-full" />
          </div>

          {/* Controls or Final Verdict */}
          {!finished ? (
            <div className="mt-5 grid grid-cols-3 gap-3">
              {LANE_INFO.map((lane) => (
                <button
                  key={lane.id}
                  type="button"
                  onClick={() => playMove(lane.id)}
                  className="btn-outline flex-col gap-0.5 rounded-[12px] py-3.5 text-center normal-case tracking-normal"
                >
                  <span className="font-mono text-xs uppercase tracking-[0.12em] text-[var(--text-primary)]">
                    {lane.label}
                  </span>
                  <span className="font-mono text-[0.62rem] text-[var(--text-muted)]">
                    Key: {lane.key}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-[12px] border border-[var(--border-hover)] bg-[var(--surface-tinted)]/65 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <Trophy className="mt-0.5 h-5 w-5 text-[var(--accent-primary)]" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{verdict}</p>
                  <p className="mt-0.5 text-xs font-mono text-[var(--text-secondary)]">
                    Final score: You {playerScore} — AI {aiScore} ·{" "}
                    {Math.round((aiScore / TOTAL_ROUNDS) * 100)}% model hit rate (random baseline:
                    33%).
                  </p>
                </div>
              </div>
              <button type="button" onClick={handleReset} className="btn-primary py-2.5 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Play Again
              </button>
            </div>
          )}

          {/* Compact Round History Strip */}
          {rounds.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {rounds.map((r) => (
                <span
                  key={r.round}
                  title={`Round ${r.round}: You ${r.player}, AI ${r.ai} (${r.confidence}%)`}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-[0.64rem] border ${
                    r.aiCorrect
                      ? "border-[var(--accent-secondary)]/50 bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]"
                      : "border-[var(--status-ok)]/40 bg-[var(--status-ok)]/10 text-[var(--status-ok)]"
                  }`}
                >
                  {r.player}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
