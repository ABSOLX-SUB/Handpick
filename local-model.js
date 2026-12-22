// Share the model between skill matching and interview review. Callers own their results.
let encoder;
export async function encodeTexts(texts) {
  if (!encoder)
    encoder = import("@huggingface/transformers")
      .then(({ pipeline, env }) => {
        env.allowRemoteModels = false;
        env.localModelPath = process.cwd() + "/models/";
        return pipeline("feature-extraction", "minilm", {
          dtype: "q8",
          device: "cpu",
          local_files_only: true,
          session_options: { intraOpNumThreads: 2 },
        });
      })
      .catch((err) => {
        encoder = null;
        throw err;
      });
  const run = await encoder;
  const out = await run(
    texts.map((t) => t.toLowerCase()),
    { pooling: "mean", normalize: true },
  );
  return out.tolist();
}
