import { existsSync } from "node:fs";
import { resolve } from "node:path";

const files = [
  "config.json",
  "tokenizer_config.json",
  "tokenizer.json",
  "preprocessor_config.json",
  "generation_config.json",
  "onnx/decoder_model_merged_quantized.onnx",
  "onnx/encoder_model_quantized.onnx",
];
export const speechAvailable = files.every((name) =>
  existsSync(resolve("models/whisper-en", name)),
);
let engine;
export async function transcribe(samples) {
  if (!engine) {
    engine = import("@huggingface/transformers")
      .then(({ pipeline, env }) => {
        env.allowRemoteModels = false;
        env.localModelPath = process.cwd() + "/models/";
        return pipeline("automatic-speech-recognition", "whisper-en", {
          dtype: "q8",
          device: "cpu",
          local_files_only: true,
          session_options: { intraOpNumThreads: 2 },
        });
      })
      .catch((error) => {
        engine = null;
        throw error;
      });
  }
  const run = await engine;
  const result = await run(samples, {
    max_new_tokens: Math.min(150, Math.ceil(samples.length / 16000) * 7 + 10),
  });
  return result.text.trim().replace(/\s+/g, " ");
}

export function installSpeech({
  app,
  auth,
  pro,
  demo,
  rateLimit,
  check,
  inviteAccess,
}) {
  let inFlight = 0;
  const limit = rateLimit({ windowMs: 60000, limit: 65 });
  const handle = async (req, res) => {
    check(
      speechAvailable,
      "Speech model unavailable. Use a written transcript.",
      503,
    );
    const { pcm, consent } = req.body || {};
    check(consent === true, "Confirm everyone's permission first.");
    check(
      typeof pcm === "string" &&
        pcm.length <= 860000 &&
        /^[A-Za-z0-9+/]+={0,2}$/.test(pcm),
      "Invalid audio chunk.",
    );
    const buffer = Buffer.from(pcm, "base64");
    check(
      buffer.length >= 8000 &&
        buffer.length <= 640000 &&
        buffer.length % 2 === 0,
      "Use 0.25–20 seconds of 16 kHz mono audio.",
    );
    check(inFlight < 3, "Transcription is busy. Try again shortly.", 429);
    inFlight++;
    try {
      const samples = new Float32Array(buffer.length / 2);
      let energy = 0;
      for (let i = 0; i < samples.length; i++) {
        samples[i] = buffer.readInt16LE(i * 2) / 32768;
        energy += samples[i] ** 2;
      }
      const text =
        energy / samples.length < 0.000001 ? "" : await transcribe(samples);
      res.json({ text });
    } finally {
      inFlight--;
    }
  };
  app.post("/api/interview-audio", ...(demo ? [] : [auth, pro]), limit, handle);
  if (inviteAccess)
    app.post("/api/voice/:id/audio", inviteAccess, limit, handle);
}
