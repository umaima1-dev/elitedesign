import { supabaseAdmin } from "@/lib/supabase/admin";
import Reindex from "./Reindex";

export const dynamic = "force-dynamic";

export default async function Knowledge() {
  const { count } = await supabaseAdmin().from("kb_chunks").select("id", { count: "exact", head: true });
  return (
    <>
      <h1>Chatbot knowledge</h1>
      <div className="panel">
        <p>
          The student help bubble answers from the platform guide (<code>src/lib/platform-guide.ts</code>), every published lesson and
          task, and all text, prompt, Markdown and HTML resources. Gemini creates the embeddings, they are stored in pgvector, and Groq writes the answers.
        </p>
        <p className="muted">Currently indexed: <b>{count ?? 0}</b> chunks. Re-index after you change lessons, tasks or resources.</p>
        <Reindex />
      </div>
    </>
  );
}
