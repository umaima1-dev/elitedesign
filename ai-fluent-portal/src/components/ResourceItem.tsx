"use client";

import { useState } from "react";
import type { Resource } from "@/lib/types";

const LABEL: Record<string, string> = {
  link: "Link",
  file: "File",
  text: "Text",
  prompt: "Prompt",
  markdown: "Markdown",
  html: "HTML",
  skill: "Skill",
  zip: "Zip",
};

export default function ResourceItem({ r }: { r: Resource }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const hasText = !!r.content;
  const isLink = !r.content && !r.storage_path && !!r.url;

  async function copy() {
    try {
      await navigator.clipboard.writeText(r.content || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="resource">
      <header>
        <div>
          <span className="kind">{LABEL[r.kind] ?? r.kind}</span>
          <h4>{r.title}</h4>
          {r.description && <p>{r.description}</p>}
        </div>
        <div className="row" style={{ flex: "none" }}>
          {hasText && (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => setOpen((o) => !o)}>
                {open ? "Hide" : "Preview"}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={copy}>
                {copied ? "Copied" : "Copy"}
              </button>
            </>
          )}
          <a className="btn btn-sm" href={`/api/resources/${r.id}/download`} {...(isLink ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {isLink ? "Open ↗" : "Download"}
          </a>
        </div>
      </header>
      {hasText && open && <pre>{r.content}</pre>}
    </div>
  );
}
