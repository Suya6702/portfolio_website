import { Mic, MicOff, Square, Volume2, VolumeX } from "lucide-react";
import { usePortfolio } from "../../context/PortfolioContext";

const STATE_LABEL: Record<string, string> = {
  idle: "Voice Ready · Opt-in",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking",
};

export function VoiceVisualizerPill() {
  const {
    activeVoiceState,
    voiceMuted,
    toggleVoiceMute,
    voiceTranscript,
    voiceError,
    clearVoiceError,
    startVoiceCapture,
    stopVoiceCapture,
    stopSpeaking,
  } = usePortfolio();

  const isListening = activeVoiceState === "listening";
  const isSpeaking = activeVoiceState === "speaking";
  const isThinking = activeVoiceState === "thinking";

  const handlePrimaryVoice = () => {
    if (isListening) {
      stopVoiceCapture();
    } else if (isSpeaking) {
      stopSpeaking();
    } else {
      void startVoiceCapture();
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-3 py-1.5 backdrop-blur-xl">
        {/* Explicit Opt-in Voice Trigger */}
        <button
          type="button"
          onClick={handlePrimaryVoice}
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.72rem] font-mono uppercase tracking-[0.1em] transition-all cursor-pointer ${
            isListening
              ? "bg-[var(--accent-secondary)] text-[#FBF5EE]"
              : isSpeaking
                ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                : "text-[var(--text-primary)] hover:bg-[var(--wash-hover)]"
          }`}
        >
          {isListening ? (
            <>
              <Square className="h-3 w-3 fill-current" />
              Stop Listening
            </>
          ) : isSpeaking ? (
            <>
              <Volume2 className="h-3.5 w-3.5 animate-pulse" />
              Stop Speaking
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Talk to AI
            </>
          )}
        </button>

        {/* Live Status Bars */}
        <div className="flex items-center gap-2 border-l border-[var(--border-subtle)] pl-2.5 pr-1">
          <div className="flex h-4 items-center gap-0.5" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={`w-[2.5px] rounded-full transition-all duration-150 ${
                  isListening || isSpeaking || isThinking
                    ? "bg-[var(--accent-primary)] animate-pulse"
                    : "bg-[var(--text-muted)]/60"
                }`}
                style={{
                  height:
                    isListening || isSpeaking
                      ? `${8 + ((i * 5) % 9)}px`
                      : isThinking
                        ? "10px"
                        : "4px",
                  animationDelay: `${i * 110}ms`,
                }}
              />
            ))}
          </div>
          <span className="text-[0.68rem] font-mono uppercase tracking-[0.12em] text-[var(--text-secondary)]">
            {STATE_LABEL[activeVoiceState]}
          </span>
        </div>

        {/* Always-Visible Mute Control */}
        <button
          type="button"
          onClick={toggleVoiceMute}
          aria-label={voiceMuted ? "Unmute AI voice" : "Mute AI voice"}
          title={voiceMuted ? "Voice muted" : "Mute AI voice output"}
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors cursor-pointer ${
            voiceMuted
              ? "border-[var(--status-err)]/50 text-[var(--status-err)]"
              : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
          }`}
        >
          {voiceMuted ? <VolumeX className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5 opacity-70" />}
        </button>
      </div>

      {/* Live Transcript / Error Feedback */}
      {voiceTranscript && (
        <p className="max-w-md rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 px-3.5 py-1 text-xs font-mono text-[var(--text-secondary)] backdrop-blur-md">
          “{voiceTranscript}”
        </p>
      )}
      {voiceError && (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--status-err)]/35 bg-[var(--surface-card)]/95 px-3 py-1.5 text-xs text-[var(--status-err)]">
          <span>{voiceError}</span>
          <button
            type="button"
            onClick={clearVoiceError}
            className="font-mono uppercase underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
