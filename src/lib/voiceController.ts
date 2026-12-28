interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

export interface VoiceCallbacks {
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
  onAudioLevel?: (level: number) => void;
}

/**
 * Unified Voice Controller:
 * - Primary STT: Native Browser Web Speech API (Chrome, Edge, Safari)
 * - Fallback STT: Short audio clip recorded & POSTed to /api/voice/stt (Workers AI Whisper)
 * - Primary TTS: /api/voice/tts (Workers AI MeloTTS / Deepgram Aura)
 * - Fallback TTS: window.speechSynthesis API
 */
export class VoiceController {
  private recognition: SpeechRecognitionLike | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private levelTimer: number | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private speakingLevelTimer: number | null = null;
  private muted = false;

  public get isNativeSpeechSupported(): boolean {
    if (typeof window === "undefined") return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopSpeaking();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public async startListening(callbacks: VoiceCallbacks): Promise<"web-speech" | "whisper-fallback"> {
    this.stopSpeaking();
    this.stopListening();

    // Start microphone analyser for live particle reactivity (best effort)
    this.startMicAnalyser(callbacks.onAudioLevel).catch(() => {
      // Non-fatal if mic visualizer permission is denied or unavailable
    });

    if (this.isNativeSpeechSupported) {
      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition!;
      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = "en-US";

      let finalText = "";
      rec.onresult = (event) => {
        let interim = "";
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? "";
          if (result.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        if (interim) callbacks.onInterim?.(interim.trim());
        if (finalText) callbacks.onInterim?.(finalText.trim());
      };

      rec.onerror = (event) => {
        if (event.error !== "aborted" && event.error !== "no-speech") {
          callbacks.onError?.(`Microphone error: ${event.error}`);
        }
      };

      rec.onend = () => {
        this.cleanupMic();
        const cleaned = finalText.trim();
        if (cleaned) {
          callbacks.onFinal?.(cleaned);
        }
        callbacks.onEnd?.();
      };

      this.recognition = rec;
      rec.start();
      return "web-speech";
    }

    // Firefox / unsupported browser fallback: MediaRecorder -> /api/voice/stt (Workers AI Whisper)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      this.cleanupMic();
      callbacks.onError?.("Voice input is not supported in this browser. Try typing in the Co-Pilot.");
      callbacks.onEnd?.();
      return "whisper-fallback";
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.mediaStream = stream;
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream);

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
      this.cleanupMic();
      try {
        const blob = new Blob(chunks, { type: "audio/webm" });
        const formData = new FormData();
        formData.append("audio", blob, "voice.webm");
        const res = await fetch("/api/voice/stt", { method: "POST", body: formData });
        if (!res.ok) throw new Error("STT fallback unavailable");
        const data = (await res.json()) as { transcript?: string };
        const text = data.transcript?.trim() ?? "";
        if (text) callbacks.onFinal?.(text);
        else callbacks.onError?.("No speech detected. Try again or type your message.");
      } catch {
        callbacks.onError?.("Whisper transcription requires a connected Cloudflare Worker. You can type directly instead.");
      } finally {
        callbacks.onEnd?.();
      }
    };

    this.mediaRecorder = recorder;
    recorder.start();
    // Cap recording to 7 seconds to stay friendly to free-tier Workers AI neurons
    window.setTimeout(() => {
      if (this.mediaRecorder && this.mediaRecorder.state === "recording") {
        this.mediaRecorder.stop();
      }
    }, 7000);
    return "whisper-fallback";
  }

  public stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state === "recording") {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    this.cleanupMic();
  }

  public async speak(
    text: string,
    options: {
      onStart?: () => void;
      onEnd?: () => void;
      onAudioLevel?: (level: number) => void;
    } = {}
  ): Promise<void> {
    if (this.muted || !text.trim()) {
      options.onEnd?.();
      return;
    }

    this.stopSpeaking();
    // Enforce "Speak Short, Show Rich": cap spoken summary at ~2 concise sentences
    const shortText = trimToSpokenSummary(text);
    options.onStart?.();

    // Try Workers AI TTS first
    try {
      const res = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: shortText }),
      });
      if (res.ok && (res.headers.get("content-type")?.includes("audio/") ?? false)) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        this.activeAudio = audio;

        this.speakingLevelTimer = window.setInterval(() => {
          options.onAudioLevel?.(0.32 + Math.random() * 0.45);
        }, 90);

        audio.onended = () => {
          URL.revokeObjectURL(url);
          this.stopSpeaking();
          options.onAudioLevel?.(0);
          options.onEnd?.();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          this.fallbackSpeechSynthesis(shortText, options);
        };
        await audio.play();
        return;
      }
    } catch {
      // Automatically fall back to browser speechSynthesis
    }

    this.fallbackSpeechSynthesis(shortText, options);
  }

  private fallbackSpeechSynthesis(
    text: string,
    options: {
      onEnd?: () => void;
      onAudioLevel?: (level: number) => void;
    }
  ): void {
    if (this.muted || typeof window === "undefined" || !("speechSynthesis" in window)) {
      options.onAudioLevel?.(0);
      options.onEnd?.();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.03;
      utterance.pitch = 1.0;

      this.speakingLevelTimer = window.setInterval(() => {
        options.onAudioLevel?.(0.28 + Math.random() * 0.42);
      }, 100);

      utterance.onend = () => {
        this.clearSpeakingTimer();
        options.onAudioLevel?.(0);
        options.onEnd?.();
      };
      utterance.onerror = () => {
        this.clearSpeakingTimer();
        options.onAudioLevel?.(0);
        options.onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      this.clearSpeakingTimer();
      options.onAudioLevel?.(0);
      options.onEnd?.();
    }
  }

  public stopSpeaking(): void {
    this.clearSpeakingTimer();
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
      this.activeAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  private clearSpeakingTimer(): void {
    if (this.speakingLevelTimer !== null) {
      clearInterval(this.speakingLevelTimer);
      this.speakingLevelTimer = null;
    }
  }

  private async startMicAnalyser(onLevel?: (level: number) => void): Promise<void> {
    if (!onLevel || !navigator.mediaDevices?.getUserMedia) return;
    if (!this.mediaStream) {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioCtx = new AudioCtx();
    const source = this.audioCtx.createMediaStreamSource(this.mediaStream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 64;
    source.connect(this.analyser);

    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.levelTimer = window.setInterval(() => {
      if (!this.analyser) return;
      this.analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      onLevel(Math.min(1, sum / (data.length * 140)));
    }, 60);
  }

  private cleanupMic(): void {
    if (this.levelTimer !== null) {
      clearInterval(this.levelTimer);
      this.levelTimer = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) track.stop();
      this.mediaStream = null;
    }
  }
}

function trimToSpokenSummary(raw: string): string {
  const clean = raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = clean.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length > 0) {
    return sentences.slice(0, 2).join(" ").trim();
  }
  return clean.slice(0, 220);
}
