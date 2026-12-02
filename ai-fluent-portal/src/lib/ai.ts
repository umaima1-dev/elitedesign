// Gemini = embeddings (pgvector, 768 dims). Groq = chat answers (OpenAI-compatible API).

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
export const EMBED_DIM = 768;

function embedModel() {
  return process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";
}

async function geminiBatch(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"): Promise<number[][]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const model = `models/${embedModel()}`;
  const res = await fetch(`${GEMINI_BASE}/${model}:batchEmbedContents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      requests: texts.map((text) => ({
        model,
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: EMBED_DIM,
      })),
    }),
  });
  if (!res.ok) throw new Error(`Gemini embeddings failed (${res.status}): ${await res.text()}`);
  const json = await res.json();
  return (json.embeddings as { values: number[] }[]).map((e) => e.values);
}

export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) {
    out.push(...(await geminiBatch(texts.slice(i, i + 50), "RETRIEVAL_DOCUMENT")));
  }
  return out;
}

export async function embedQuery(text: string): Promise<number[]> {
  return (await geminiBatch([text], "RETRIEVAL_QUERY"))[0];
}

export const toPgVector = (v: number[]) => `[${v.join(",")}]`;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function groqChat(messages: ChatMessage[]): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not set");
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  // gpt-oss models "think" before answering and that counts toward the token cap,
  // so keep the effort low and leave room for the visible reply.
  const reasoning = model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {};
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: 1500,
      ...reasoning,
    }),
  });
  if (!res.ok) throw new Error(`Groq chat failed (${res.status}): ${await res.text()}`);
  const json = await res.json();
  return json.choices?.[0]?.message?.content?.trim() || "";
}
