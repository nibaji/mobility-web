export class VoiceGuide {
  readonly available = typeof window.speechSynthesis?.speak === 'function'
    && typeof window.SpeechSynthesisUtterance === 'function';
  private current: SpeechSynthesisUtterance | undefined;

  constructor(private readonly onError: () => void) {}

  speak(text: string, { replace = true }: { replace?: boolean } = {}) {
    if (!this.available || document.hidden) return;
    if (this.current && !replace) return;
    this.stop();
    try {
      const synthesis = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(text);
      const language = document.documentElement.lang || 'en';
      utterance.lang = language;
      // Query again on each cue. Browsers may initially return an empty voice list.
      const voices = synthesis.getVoices();
      const voice = voices.find((voice) => voice.lang === language)
        ?? voices.find((voice) => voice.lang.split('-')[0] === language.split('-')[0] && voice.default);
      if (voice) utterance.voice = voice;
      this.current = utterance;
      utterance.onend = () => {
        if (this.current === utterance) this.current = undefined;
      };
      utterance.onerror = () => {
        if (this.current !== utterance) return;
        this.current = undefined;
        this.onError();
      };
      synthesis.speak(utterance);
    } catch {
      this.current = undefined;
      this.onError();
    }
  }

  stop = () => {
    if (!this.current) return;
    this.current = undefined;
    window.speechSynthesis.cancel();
  };
}
