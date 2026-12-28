import { useEffect, useState, type FormEvent } from "react";
import { Check, Copy, FileText, Mail, Send, Sparkles } from "lucide-react";
import { siteConfig } from "../../data/siteConfig";
import { usePortfolio } from "../../context/PortfolioContext";
import { ScrambleText } from "../hero/ScrambleText";

export function ContactSection({ decodeReady = true }: { decodeReady?: boolean }) {
  const { setResumeOpen, setCopilotOpen, contactPrefill, setContactPrefill } = usePortfolio();
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [type, setType] = useState<"role" | "project" | "other">("project");
  const [summary, setSummary] = useState("");
  const [website, setWebsite] = useState(""); // honeypot spam field
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (contactPrefill) {
      setSummary(contactPrefill);
      setType("project");
      setContactPrefill("");
    }
  }, [contactPrefill, setContactPrefill]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(siteConfig.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (website) return; // Honeypot tripped silently
    setStatus("sending");
    setFeedback("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, type, summary }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !data.success) {
        throw new Error(data.message ?? "Could not send message right now.");
      }
      setStatus("sent");
      setFeedback(
        data.message ?? "Message received — Suyash will reply to your inbox shortly."
      );
      setName("");
      setEmail("");
      setSummary("");
    } catch (err) {
      setStatus("error");
      setFeedback(
        err instanceof Error
          ? err.message
          : `Delivery failed. Please email ${siteConfig.email} directly.`
      );
    }
  };

  return (
    <section
      id="contact"
      className="relative scroll-mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Neutral Invitation */}
          <div className="lg:col-span-5">
            <p className="type-micro text-[var(--accent-primary)]">03 · Contact</p>
            <h2 className="type-h2 mt-3 text-[var(--text-primary)]">
              <ScrambleText
                text="Have a role or product you want "
                triggerOnView
                start={decodeReady}
                durationMs={660}
              />
              <span className="italic">
                <ScrambleText
                  text="built?"
                  triggerOnView
                  start={decodeReady}
                  delayMs={220}
                  durationMs={520}
                />
              </span>
              <ScrambleText
                text=" Let’s talk."
                triggerOnView
                start={decodeReady}
                delayMs={360}
                durationMs={560}
              />
            </h2>
            <p className="type-lead mt-4 text-[var(--text-secondary)]">
              Whether you’re hiring for a full-stack / AI engineering role or scoping an MVP from
              scratch, reach out directly with context and goals.
            </p>

            {/* 1-Click Email Copy */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border-hover)] bg-[var(--surface-card)] px-4 py-2.5 font-mono text-xs text-[var(--text-primary)] transition-all hover:bg-[var(--wash-hover)] cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {siteConfig.email}
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                )}
              </button>
              {copied && (
                <span className="font-mono text-[0.7rem] text-[var(--status-ok)]">
                  Copied to clipboard
                </span>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setResumeOpen(true)}
                className="btn-outline py-2.5 text-xs"
              >
                <FileText className="h-3.5 w-3.5" />
                Preview Resume PDF
              </button>
              <button
                type="button"
                onClick={() => setCopilotOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-mono text-[0.72rem] uppercase tracking-[0.1em] text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Scope via AI Co-Pilot
              </button>
            </div>

            <p className="mt-6 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 font-mono text-[0.7rem] leading-relaxed text-[var(--text-muted)]">
              Privacy note: When using the free-tier AI Co-Pilot scoper, please share high-level
              requirements only—never confidential NDA documents or secrets.
            </p>
          </div>

          {/* Right Validated Inquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-[var(--shadow-card)] space-y-4"
            >
              {/* Honeypot hidden from real users */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--text-muted)]"
                  >
                    Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="mt-1.5 w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--text-muted)]"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="mt-1.5 w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Topic
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      { id: "project", label: "Product / MVP Build" },
                      { id: "role", label: "Engineering Role" },
                      { id: "other", label: "Architecture / Other" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setType(opt.id)}
                      className={`rounded-full border px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                        type === opt.id
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-summary"
                  className="block font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--text-muted)]"
                >
                  Message / Brief
                </label>
                <textarea
                  id="contact-summary"
                  required
                  rows={4}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Share the problem you're solving, rough timeline, or role details..."
                  className="mt-1.5 w-full resize-none rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  disabled={status === "sending"}
                  className="btn-primary disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {status === "sending" ? "Sending…" : "Send Inquiry"}
                </button>
                <span className="font-mono text-[0.68rem] text-[var(--text-muted)]">
                  Routed via Cloudflare Worker → Resend / Web3Forms
                </span>
              </div>

              {feedback && (
                <p
                  role="status"
                  className={`rounded-[8px] border px-3.5 py-2.5 text-xs font-mono ${
                    status === "sent"
                      ? "border-[var(--status-ok)]/40 bg-[var(--status-ok)]/10 text-[var(--status-ok)]"
                      : "border-[var(--status-err)]/40 bg-[var(--status-err)]/10 text-[var(--status-err)]"
                  }`}
                >
                  {feedback}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
