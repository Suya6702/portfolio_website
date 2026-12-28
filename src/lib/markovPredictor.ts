export type Move = "L" | "C" | "R";

export interface PredictionResult {
  predictedMove: Move;
  confidence: number; // 33..95
  orderUsed: 0 | 1 | 2;
  probabilities: Record<Move, number>;
  patternHint: string;
}

const MOVES: Move[] = ["L", "C", "R"];

const MOVE_LABELS: Record<Move, string> = {
  L: "Left",
  C: "Center",
  R: "Right",
};

/**
 * Lightweight client-side 1st/2nd-order Markov Sequence Predictor.
 * Zero server calls, instant updates, learns a player's habit transitions in real time.
 */
export class MarkovPredictor {
  private history: Move[] = [];
  private order1: Map<string, Record<Move, number>> = new Map();
  private order2: Map<string, Record<Move, number>> = new Map();
  private frequency: Record<Move, number> = { L: 0, C: 0, R: 0 };

  public reset(): void {
    this.history = [];
    this.order1.clear();
    this.order2.clear();
    this.frequency = { L: 0, C: 0, R: 0 };
  }

  public predictNext(): PredictionResult {
    const n = this.history.length;

    // 2nd-order Markov context (last 2 moves)
    if (n >= 2) {
      const key2 = `${this.history[n - 2]}${this.history[n - 1]}`;
      const counts2 = this.order2.get(key2);
      if (counts2) {
        const total = counts2.L + counts2.C + counts2.R;
        if (total >= 2) {
          return this.buildResult(counts2, 2, `2nd-order sequence "${MOVE_LABELS[this.history[n - 2]]} → ${MOVE_LABELS[this.history[n - 1]]}"`);
        }
      }
    }

    // 1st-order Markov context (last 1 move)
    if (n >= 1) {
      const key1 = this.history[n - 1];
      const counts1 = this.order1.get(key1);
      if (counts1) {
        const total = counts1.L + counts1.C + counts1.R;
        if (total >= 2) {
          return this.buildResult(counts1, 1, `1st-order transition after "${MOVE_LABELS[this.history[n - 1]]}"`);
        }
      }
    }

    // Fallback: smoothed frequency distribution
    const totalFreq = this.frequency.L + this.frequency.C + this.frequency.R;
    if (totalFreq > 0) {
      return this.buildResult(this.frequency, 0, "Global lane bias estimate");
    }

    return {
      predictedMove: MOVES[Math.floor(Math.random() * 3)],
      confidence: 33,
      orderUsed: 0,
      probabilities: { L: 0.33, C: 0.34, R: 0.33 },
      patternHint: "Calibrating baseline (needs 2+ moves)",
    };
  }

  public observe(move: Move): void {
    const n = this.history.length;
    if (n >= 2) {
      const key2 = `${this.history[n - 2]}${this.history[n - 1]}`;
      const counts = this.order2.get(key2) ?? { L: 0, C: 0, R: 0 };
      counts[move] += 1;
      this.order2.set(key2, counts);
    }
    if (n >= 1) {
      const key1 = this.history[n - 1];
      const counts = this.order1.get(key1) ?? { L: 0, C: 0, R: 0 };
      counts[move] += 1;
      this.order1.set(key1, counts);
    }
    this.frequency[move] += 1;
    this.history.push(move);
  }

  private buildResult(
    counts: Record<Move, number>,
    orderUsed: 0 | 1 | 2,
    patternHint: string
  ): PredictionResult {
    // Laplace smoothing so probabilities stay calibrated on short sequences
    const smooth = 0.65;
    const total = counts.L + counts.C + counts.R + smooth * 3;
    const probabilities: Record<Move, number> = {
      L: (counts.L + smooth) / total,
      C: (counts.C + smooth) / total,
      R: (counts.R + smooth) / total,
    };

    let predictedMove: Move = "C";
    let maxProb = -1;
    for (const m of MOVES) {
      if (probabilities[m] > maxProb) {
        maxProb = probabilities[m];
        predictedMove = m;
      }
    }

    const orderBoost = orderUsed === 2 ? 1.08 : orderUsed === 1 ? 1.0 : 0.92;
    const confidence = Math.round(Math.min(95, Math.max(33, maxProb * 100 * orderBoost)));

    return {
      predictedMove,
      confidence,
      orderUsed,
      probabilities,
      patternHint,
    };
  }
}
