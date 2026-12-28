import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, type UIMessage } from "ai";
import {
  ArrowUp,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  GithubActivityResult,
  JDMatchResult,
  ProjectScopeResult,
  TraceMetadata,
} from "../../../shared/types";
import { usePortfolio } from "../../context/PortfolioContext";
import {
  GameLauncherCard,
  GithubActivityCard,
  JDMatchCard,
  ProjectScopeCard,
  ToolSkeleton,
} from "./GenerativeCards";
import { InspectTraceDrawer } from "./InspectTraceDrawer";

const STARTER_PROMPTS = [
  "What is your tech stack?",
  "Match a Full-Stack AI Engineer JD",
  "Scope an AI MVP for my business",
  "Show recent GitHub activity",
  "Launch the AI mini-game",
];

function extractText(message: UIMessage): string {
  return message.parts
    .filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .trim();
}

function extractTrace(message: UIMessage): TraceMetadata | null {
  for (const part of message.parts) {
    if (part.type === "data-trace" && "data" in part && part.data) {
      return part.data as TraceMetadata;
    }
  }
  return null;
}

export function CoPilotDock() {
  const {
    copilotOpen,
    setCopilotOpen,
    pendingPrompt,
    consumePendingPrompt,
    activeVoiceState,
    setActiveVoiceState,
    voiceMuted,
    toggleVoiceMute,
    startVoiceCapture,
    stopVoiceCapture,
    speakText,
    stopSpeaking,
    navigateToSection,
    toggleProjectView,
    triggerGameLaunch,
  } = usePortfolio();

  const [input, setInput] = useState("");
  const handledToolCallsRef = useRef<Set<string>>(new Set());
  const spokenMsgIdsRef = useRef<Set<string>>(new Set());
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat" }),
    []
  );

  const { messages, sendMessage, status, stop, error, addToolOutput } = useChat({
    transport,
  });

  const isStreaming = status === "submitted" || status === "streaming";

  // Sync particle thinking state with streaming lifecycle
  useEffect(() => {
    if (isStreaming) {
      setActiveVoiceState("thinking");
    } else if (activeVoiceState === "thinking") {
      setActiveVoiceState("idle");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStreaming]);

  // Execute client-side tools cleanly when AI SDK emits tool inputs
  useEffect(() => {
    for (const msg of messages) {
      for (const part of msg.parts) {
        if (!isToolUIPart(part)) continue;
        const name = getToolName(part);
        const callId = part.toolCallId;
        if (handledToolCallsRef.current.has(callId)) continue;
        if (part.state !== "input-available" && part.state !== "output-available") continue;

        if (name === "navigatePortfolio") {
          const args = (part.input ?? {}) as {
            section?: string;
            projectId?: string;
            openUnderTheHood?: boolean;
          };
          handledToolCallsRef.current.add(callId);
          if (args.projectId && args.openUnderTheHood !== undefined) {
            toggleProjectView(args.projectId, args.openUnderTheHood);
          }
          if (args.section) {
            navigateToSection(args.section);
          }
          if (part.state === "input-available") {
            void addToolOutput({
              tool: "navigatePortfolio",
              toolCallId: callId,
              output: { ok: true, navigatedTo: args.section ?? args.projectId ?? "home" },
            });
          }
        } else if (name === "launchMiniGame") {
          handledToolCallsRef.current.add(callId);
          if (part.state === "input-available") {
            void addToolOutput({
              tool: "launchMiniGame",
              toolCallId: callId,
              output: { ok: true, ready: true },
            });
          }
          triggerGameLaunch();
        }
      }
    }
  }, [messages, addToolOutput, navigateToSection, toggleProjectView, triggerGameLaunch]);

  // Speak short summary once when assistant finishes if not muted and user initiated voice/chat inside dock
  useEffect(() => {
    if (isStreaming || messages.length === 0 || voiceMuted) return;
    const last = messages[messages.length - 1];
    if (last.role !== "assistant" || spokenMsgIdsRef.current.has(last.id)) return;
    // Only auto-speak if the user opened voice explicitly earlier — keep silent by default
    if (activeVoiceState === "listening" || activeVoiceState === "thinking") {
      spokenMsgIdsRef.current.add(last.id);
      const text = extractText(last);
      if (text) void speakText(text);
    }
  }, [isStreaming, messages, voiceMuted, activeVoiceState, speakText]);

  // Consume external prompts ("Ask AI About This" or voice hero capture)
  useEffect(() => {
    if (pendingPrompt && !isStreaming) {
      const prompt = pendingPrompt;
      consumePendingPrompt();
      void sendMessage({ text: prompt });
    }
  }, [pendingPrompt, isStreaming, consumePendingPrompt, sendMessage]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status, copilotOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput("");
    void sendMessage({ text: trimmed });
  };

  return (
    <>
      {/* Persistent Return to Top Button */}
      {!copilotOpen && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Return to top"
          className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-[var(--border-hover)] bg-[var(--surface-card)]/90 px-4 py-2.5 text-xs font-mono uppercase tracking-[0.1em] text-[var(--text-primary)] shadow-[var(--shadow-card)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-btn-hover)] cursor-pointer"
        >
          <ArrowUp className="h-4 w-4 text-[var(--accent-primary)]" />

        </button>
      )}

      {/* Slide-Up / Side Dock Drawer */}
      {copilotOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Agentic AI Co-Pilot"
          className="no-print fixed inset-x-3 bottom-3 z-50 flex max-h-[82vh] flex-col overflow-hidden rounded-[16px] border border-[var(--border-hover)] bg-[var(--surface-card)]/95 shadow-[var(--shadow-card)] backdrop-blur-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[440px] sm:max-h-[78vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/85 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Agentic AI Co-Pilot
                </p>
                <p className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  RAG · 6 Tools · Inspect Trace
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleVoiceMute}
                aria-label={voiceMuted ? "Unmute voice output" : "Mute voice output"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] cursor-pointer"
              >
                {voiceMuted ? (
                  <VolumeX className="h-3.5 w-3.5 text-[var(--status-err)]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setCopilotOpen(false);
                }}
                aria-label="Close Co-Pilot"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Ask anything about Suyash’s work, architecture, or availability.
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Paste a job description for an honest fit breakdown, describe a product idea to
                    scope an MVP brief, or say “Open your resume”.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage({ text: prompt })}
                      className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[0.72rem] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const trace = !isUser ? extractTrace(msg) : null;
              const citations = trace?.chunks ?? [];

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[92%] rounded-[14px] px-3.5 py-2.5 text-[0.86rem] leading-relaxed ${isUser
                      ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-medium"
                      : "w-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-primary)]"
                      }`}
                  >
                    {msg.parts.map((part, idx) => {
                      if (part.type === "text") {
                        return (
                          <p key={idx} className="whitespace-pre-wrap">
                            {part.text}
                          </p>
                        );
                      }

                      if (isToolUIPart(part)) {
                        const toolName = getToolName(part);
                        if (part.state === "input-streaming" || part.state === "input-available") {
                          if (toolName === "matchJobDescription") {
                            return <ToolSkeleton key={idx} label="Analyzing JD fit…" />;
                          }
                          if (toolName === "scopeFreelanceProject") {
                            return <ToolSkeleton key={idx} label="Scoping MVP phases…" />;
                          }
                          if (toolName === "getGithubActivity") {
                            return <ToolSkeleton key={idx} label="Fetching GitHub activity…" />;
                          }
                          if (toolName === "navigatePortfolio") {
                            return (
                              <p
                                key={idx}
                                className="mt-2 inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[0.65rem] text-[var(--accent-primary)]"
                              >
                                Navigating portfolio…
                              </p>
                            );
                          }
                          if (toolName === "launchMiniGame") {
                            return <GameLauncherCard key={idx} />;
                          }
                          return null;
                        }

                        if (part.state === "output-available") {
                          if (toolName === "matchJobDescription") {
                            return (
                              <JDMatchCard
                                key={idx}
                                data={part.output as JDMatchResult}
                              />
                            );
                          }
                          if (toolName === "scopeFreelanceProject") {
                            return (
                              <ProjectScopeCard
                                key={idx}
                                data={part.output as ProjectScopeResult}
                              />
                            );
                          }
                          if (toolName === "getGithubActivity") {
                            return (
                              <GithubActivityCard
                                key={idx}
                                data={part.output as GithubActivityResult}
                              />
                            );
                          }
                          if (toolName === "launchMiniGame") {
                            return <GameLauncherCard key={idx} />;
                          }
                          if (toolName === "navigatePortfolio") {
                            const out = part.output as { navigatedTo?: string };
                            return (
                              <p
                                key={idx}
                                className="mt-2 inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--surface-tinted)] px-2.5 py-1 font-mono text-[0.65rem] text-[var(--accent-primary)]"
                              >
                                Opened {out.navigatedTo ?? "section"}
                              </p>
                            );
                          }
                        }

                        if (part.state === "output-error") {
                          return (
                            <p key={idx} className="mt-2 text-xs font-mono text-[var(--status-err)]">
                              Tool error: {part.errorText}
                            </p>
                          );
                        }
                      }

                      return null;
                    })}

                    {/* Clickable Source Citation Pills */}
                    {!isUser && citations.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {citations.slice(0, 3).map((c, idx) => (
                          <span
                            key={`${c.source}-${idx}`}
                            title={c.snippet}
                            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[0.6rem] text-[var(--text-secondary)]"
                          >
                            Source: <span className="text-[var(--accent-primary)]">{c.source}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Collapsed Inspect Trace Telemetry Drawer */}
                    {!isUser && trace && <InspectTraceDrawer trace={trace} />}
                  </div>
                </div>
              );
            })}

            {isStreaming && messages[messages.length - 1]?.role === "user" && (
              <ToolSkeleton label="Co-Pilot thinking…" />
            )}

            {error && (
              <div className="rounded-[8px] border border-[var(--status-err)]/40 bg-[var(--status-err)]/10 p-3 text-xs font-mono text-[var(--status-err)]">
                Could not reach `/api/chat`. Check that the Cloudflare Worker dev plugin is running.
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/90 p-3"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={activeVoiceState === "listening" ? "Stop voice input" : "Speak prompt"}
                onClick={() => {
                  if (activeVoiceState === "listening") {
                    stopVoiceCapture();
                  } else {
                    void startVoiceCapture((text) => {
                      void sendMessage({ text });
                    });
                  }
                }}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${activeVoiceState === "listening"
                  ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[#FBF5EE]"
                  : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)]"
                  }`}
              >
                {activeVoiceState === "listening" ? (
                  <Square className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask, paste a JD, or scope an MVP…"
                className="h-10 flex-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={() => stop()}
                  aria-label="Stop generation"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-secondary)] text-[#FBF5EE] cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--text-on-accent)] transition-opacity disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-center font-mono text-[0.58rem] text-[var(--text-muted)]">
              Do not paste confidential NDA docs or credentials.
            </p>
          </form>
        </div>
      )}
    </>
  );
}
