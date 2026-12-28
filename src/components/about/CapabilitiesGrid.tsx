import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { capabilityPillars, labExperiments } from "../../data/capabilities";
import { ScrambleText } from "../hero/ScrambleText";

export function CapabilitiesGrid() {
  return (
    <section id="about" className="relative scroll-mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="type-micro text-[var(--accent-primary)]">
              02 · About &amp; Capabilities
            </p>
            <h2 className="type-h2 mt-3 text-[var(--text-primary)]">
              <ScrambleText text="Built for " triggerOnView durationMs={560} />
              <span className="italic">
                <ScrambleText text="end-to-end" triggerOnView delayMs={180} durationMs={660} />
              </span>
              <ScrambleText text=" execution" triggerOnView delayMs={320} durationMs={620} />
            </h2>
          </div>
          <p className="max-w-md text-[0.95rem] leading-relaxed text-[var(--text-secondary)]">
            No arbitrary skill percentages—just three core engineering pillars grounded in shipped
            software, clear trade-offs, and measurable reliability.
          </p>
        </div>

        {/* 3 Plain-English Capability Pillars */}
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {capabilityPillars.map((pillar, index) => (
            <motion.div
              key={pillar.index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: index * 0.08 }}
              className="flex flex-col justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-7 shadow-[var(--shadow-card)] transition-colors hover:border-[var(--border-hover)]"
            >
              <div>
                <span className="font-mono text-xs tracking-[0.14em] text-[var(--accent-primary)]">
                  PILLAR {pillar.index}
                </span>
                <h3 className="type-h3 mt-3 text-[var(--text-primary)]">{pillar.title}</h3>
                <p className="mt-3 text-[0.92rem] leading-relaxed text-[var(--text-secondary)]">
                  {pillar.summary}
                </p>
              </div>

              <div className="mt-6">
                <p className="border-t border-[var(--border-subtle)] pt-4 text-[0.82rem] font-medium italic text-[var(--text-primary)]">
                  “{pillar.outcome}”
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {pillar.tools.map((tool) => (
                    <span
                      key={tool}
                      className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-[0.67rem] text-[var(--text-secondary)]"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Curated Open Source & Engineering Lab Strip */}
        <div className="mt-14">
          <div className="mb-5 flex items-center justify-between">
            <p className="type-micro text-[var(--text-muted)]">
              Open Source &amp; Engineering Lab
            </p>
            <span className="font-mono text-[0.7rem] text-[var(--text-muted)]">
              4 Curated Artifacts
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {labExperiments.map((exp) => (
              <a
                key={exp.title}
                href={exp.href}
                target={exp.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                className="group rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-card)]/80 p-4 transition-all hover:border-[var(--border-hover)] hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[var(--surface-tinted)] px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[var(--accent-primary)]">
                    {exp.tag}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-primary)]" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                  {exp.title}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {exp.description}
                </p>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
