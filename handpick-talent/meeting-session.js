import worklet from "./meeting-audio.js?url&no-inline";

function toBase64(samples) {
  const bytes = new Uint8Array(samples.buffer);
  let data = "";
  for (let i = 0; i < bytes.length; i += 8192)
    data += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(data);
}

// One consented one-to-one browser call. The tab and local mic remain
// independent. No video frames, meeting URLs or account identifiers are read.
export function meetingSession({ state, report, transcript, interviewId }) {
  let ctx,
    tab,
    mic,
    closed = false,
    finishing = false,
    queue = Promise.resolve(),
    count = 0,
    timer;
  const streams = [],
    nodes = [],
    turns = [],
    abort = new AbortController();
  function stopTracks() {
    for (const stream of streams)
      for (const track of stream.getTracks()) track.stop();
  }
  function dispose() {
    if (closed) return;
    closed = true;
    turns.length = 0;
    clearTimeout(timer);
    stopTracks();
    abort.abort();
    for (const { node } of nodes) node.disconnect();
    ctx?.close().catch(() => {});
  }
  function watch(stream) {
    streams.push(stream);
    if (closed) {
      stopTracks();
      throw Error("Sharing stopped.");
    }
    for (const track of stream.getTracks())
      track.onended = () =>
        stop("Audio sharing ended. Review the partial transcript.");
  }
  function enqueue(speaker, { samples, start }) {
    if (closed) return;
    if (++count > 10) {
      stop("Transcription fell behind. Check the transcript for gaps.");
      return;
    }
    queue = queue
      .then(async () => {
        if (closed) return;
        const response = await fetch(
          interviewId
            ? "/api/voice/" + encodeURIComponent(interviewId) + "/audio"
            : "/api/interview-audio",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(30000)]),
            body: JSON.stringify({ pcm: toBase64(samples), consent: true }),
          },
        );
        if (!response.ok)
          throw Error(
            "Transcription stopped. Check the partial transcript before continuing.",
          );
        const { text } = await response.json();
        if (text && !closed) {
          turns.push({ speaker, text, start });
          turns.sort((x, y) => x.start - y.start);
          transcript(
            interviewId
              ? turns.map((t) => t.text).join(" ")
              : turns.map((t) => t.speaker + ": " + t.text).join("\n"),
          );
        }
      })
      .catch(() => {
        if (!closed) {
          dispose();
          state("idle");
          report("Transcription stopped. Check your text before continuing.");
        }
      })
      .finally(() => count--);
  }
  function channel(stream, speaker) {
    const source = ctx.createMediaStreamSource(
      new MediaStream(stream.getAudioTracks()),
    );
    const node = new AudioWorkletNode(ctx, "meeting-audio", {
      numberOfOutputs: 0,
      channelCount: 1,
      channelCountMode: "explicit",
    });
    node.onprocessorerror = () =>
      stop("The audio input stopped. Review the partial transcript.");
    const flushed = new Promise((resolve) => {
      node.port.onmessage = ({ data }) =>
        data.stopped ? resolve() : enqueue(speaker, data);
    });
    nodes.push({ node, flushed });
    source.connect(node);
  }
  async function stop(message) {
    if (closed || finishing) return;
    finishing = true;
    clearTimeout(timer);
    stopTracks();
    if (message) report(message);
    if (nodes.length) {
      state("finishing");
      for (const { node } of nodes) node.port.postMessage("stop");
      await Promise.race([
        Promise.all(nodes.map((n) => n.flushed)),
        new Promise((r) => setTimeout(r, 800)),
      ]);
      await queue;
    }
    if (closed) return;
    const silent = !turns.length;
    dispose();
    state("idle");
    if (!message && silent)
      report(
        interviewId
          ? "No speech was detected. Try the microphone again or type your answer."
          : "No speech was transcribed. Check your microphone and shared tab audio, or paste a transcript.",
      );
  }
  async function start() {
    try {
      ctx = new AudioContext({ sampleRate: 16000 });
      const resumed = ctx.resume();
      if (!interviewId) {
        tab = await navigator.mediaDevices.getDisplayMedia({
          video: { displaySurface: "browser" },
          audio: { suppressLocalAudioPlayback: false },
          selfBrowserSurface: "exclude",
          systemAudio: "exclude",
          surfaceSwitching: "exclude",
        });
        watch(tab);
        if (
          tab.getVideoTracks()[0]?.getSettings().displaySurface !== "browser" ||
          !tab.getAudioTracks().length
        )
          throw Error(
            "Select a meeting browser tab and turn on Share tab audio. Windows and entire screens aren’t supported.",
          );
      }
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      watch(mic);
      await resumed;
      await ctx.audioWorklet.addModule(worklet);
      if (closed) return;
      if (
        ctx.state !== "running" ||
        streams.some((s) => s.getAudioTracks()[0]?.readyState !== "live")
      )
        throw Error("Both audio sources need to be active. Please reconnect.");
      channel(mic, interviewId ? "Candidate" : "Interviewer");
      if (tab) channel(tab, "Candidate");
      state("listening");
      timer = setTimeout(
        () =>
          stop(
            interviewId
              ? "Two minutes reached. Check your answer."
              : "The 45-minute session ended. Review the transcript.",
          ),
        (interviewId ? 2 : 45) * 60 * 1000,
      );
    } catch (error) {
      if (closed) return;
      dispose();
      report(
        interviewId
          ? "Couldn’t use your microphone. Check access or type your answer."
          : error instanceof DOMException
            ? "Couldn’t access both audio sources. Allow your microphone and share a meeting tab with audio, or paste a transcript."
            : error.message,
      );
      state("idle");
    }
  }
  return { start, stop, dispose };
}
