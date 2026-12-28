import { useState } from "react";
import { Activity, ChevronDown, ChevronRight } from "lucide-react";
import type { TraceMetadata } from "../../../shared/types";

export function InspectTraceDrawer({ trace }: { trace: TraceMetadata }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-2.5 border-t border-[var(--border-subtle)]/70 pt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-[var(--text-muted)] transition-colors hover:text-[var(--accent-primary)] cursor-pointer"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <Activity className="h-3 w-3 text-[var(--accent-primary)]" />
        Inspect Trace
        <span className="ml-1 text-[var(--text-muted)]/70">· {trace.ttftMs}ms TTFT</span>
      </button>

      {open && (
        <div className="mt-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 font-mono text-[0.68rem] text-[var(--text-secondary)] space-y-2.5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div>
              <p className="text-[0.6rem] uppercase text-[var(--text-muted)]">Intent</p>
              <p className="mt-0.5 text-[var(--text-primary)]">{trace.intent}</p>
            </div>
            <div>
              <p className="text-[0.6rem] uppercase text-[var(--text-muted)]">Runtime</p>
              <p className="mt-0.5 text-[var(--accent-primary)]">{trace.mode}</p>
            </div>
            <div>
              <p className="text-[0.6rem] uppercase text-[var(--text-muted)]">TTFT</p>
              <p className="mt-0.5 text-[var(--text-primary)]">{trace.ttftMs} ms</p>
            </div>
            <div>
              <p className="text-[0.6rem] uppercase text-[var(--text-muted)]">Tokens</p>
              <p className="mt-0.5 text-[var(--text-primary)]">
                {trace.tokens ? `${trace.tokens.prompt}→${trace.tokens.completion}` : "cache"}
              </p>
            </div>
          </div>

          {trace.toolsInvoked.length > 0 && (
            <div>
              <p className="text-[0.6rem] uppercase text-[var(--text-muted)]">Tools Invoked</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {trace.toolsInvoked.map((tool) => (
                  <span
                    key={tool}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[0.64rem] text-[var(--accent-primary)]"
                  >
                    {tool}()
                  </span>
                ))}
              </div>
            </div>
          )}

          {trace.chunks.length > 0 && (
            <div>
              <p className="text-[0.6rem] uppercase text-[var(--text-muted)]">
                Retrieved Vector Chunks ({trace.chunks.length})
              </p>
              <ul className="mt-1 space-y-1">
                {trace.chunks.map((c, idx) => (
                  <li
                    key={`${c.source}-${c.section}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded bg-[var(--surface-card)] px-2 py-1"
                  >
                    <span className="truncate">
                      <span className="text-[var(--accent-primary)]">{c.source}</span>{" "}
                      <span className="text-[var(--text-muted)]">§ {c.section}</span>
                    </span>
                    <span className="shrink-0 text-[var(--status-ok)]">
                      {c.score.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
