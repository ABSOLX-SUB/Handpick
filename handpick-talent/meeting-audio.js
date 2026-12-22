// Runs in an AudioWorklet at 16 kHz. Keep the start of each utterance and
// release on quiet gaps, with a hard upper bound even for continuous audio.
class MeetingAudio extends AudioWorkletProcessor {
  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      if (data === "stop") {
        this.flush();
        this.done = true;
        this.port.postMessage({ stopped: true });
      }
    };
    this.reset();
  }
  reset() {
    this.buffer = new Int16Array(16 * sampleRate);
    this.length = 0;
    this.quiet = 0;
    this.voiced = 0;
  }
  flush() {
    if (this.voiced > sampleRate * 0.13 && this.length >= sampleRate * 0.25) {
      const samples = this.buffer.slice(0, this.length);
      this.port.postMessage(
        { samples, start: currentTime - this.length / sampleRate },
        [samples.buffer],
      );
    }
    this.reset();
  }
  process(inputs) {
    if (this.done) return false;
    const audio = inputs[0]?.[0];
    if (!audio) return true;
    let power = 0;
    for (const v of audio) power += v * v;
    const voice = power / audio.length > 0.000009;
    this.quiet = voice ? 0 : this.quiet + audio.length;
    if (voice) this.voiced += audio.length;
    if (this.length + audio.length > this.buffer.length) this.flush();
    for (const v of audio)
      this.buffer[this.length++] = Math.round(
        Math.max(-1, Math.min(1, v)) * 32767,
      );
    if (!this.voiced && this.length > sampleRate * 0.25) {
      this.buffer.copyWithin(0, this.length - sampleRate * 0.12, this.length);
      this.length = sampleRate * 0.12;
    }
    if (this.voiced && this.quiet > sampleRate * 0.82) this.flush();
    return true;
  }
}
registerProcessor("meeting-audio", MeetingAudio);
