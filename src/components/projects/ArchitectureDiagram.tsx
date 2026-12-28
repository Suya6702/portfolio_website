import { ArrowRight } from "lucide-react";
import type { ArchitectureBlock } from "../../data/projects";

export function ArchitectureDiagram({ blocks }: { blocks: ArchitectureBlock[] }) {
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
      {blocks.map((block, idx) => (
        <div key={block.step} className="relative flex flex-col">
          <div className="h-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 transition-colors hover:border-[var(--border-hover)]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[0.65rem] tracking-[0.14em] text-[var(--text-muted)]">
                NODE {block.step}
              </span>
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[var(--accent-primary)]">
                {block.tag}
              </span>
            </div>
            <p className="mt-2 font-mono text-[0.78rem] font-medium text-[var(--text-primary)]">
              {block.title}
            </p>
            <p className="mt-1.5 text-[0.76rem] leading-relaxed text-[var(--text-secondary)]">
              {block.detail}
            </p>
          </div>
          {idx < blocks.length - 1 && (
            <ArrowRight
              aria-hidden="true"
              className="hidden lg:block absolute -right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--accent-primary)]/70 z-10 bg-[var(--bg-subtle)] rounded-full"
            />
          )}
        </div>
      ))}
    </div>
  );
}
