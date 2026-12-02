export type VideoEmbed =
  | { type: "iframe"; src: string }
  | { type: "video"; src: string }
  | { type: "none" };

/**
 * Turns whatever the admin pastes into something embeddable.
 * Accepts YouTube, Vimeo, Google Drive, direct video files, GHL / other player
 * URLs, or a full <iframe ...> embed snippet.
 */
export function toEmbed(input: string | null | undefined): VideoEmbed {
  if (!input || !input.trim()) return { type: "none" };
  let url = input.trim();

  const iframeSrc = url.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  if (iframeSrc) url = iframeSrc[1];
  if (url.startsWith("//")) url = "https:" + url;

  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { type: "none" };
  }
  const host = u.hostname.replace(/^www\./, "");

  if (host === "youtu.be") {
    return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0` };
  }
  if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    const v = u.searchParams.get("v");
    const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]+)/);
    const id = v || (m && m[2]);
    if (id) return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
  }
  if (host === "vimeo.com") {
    const id = u.pathname.split("/").filter(Boolean)[0];
    if (id && /^\d+$/.test(id)) return { type: "iframe", src: `https://player.vimeo.com/video/${id}` };
  }
  if (host === "drive.google.com") {
    const m = u.pathname.match(/\/file\/d\/([\w-]+)/);
    const id = m ? m[1] : u.searchParams.get("id");
    if (id) return { type: "iframe", src: `https://drive.google.com/file/d/${id}/preview` };
  }
  if (/\.(mp4|webm|mov)(\?|$)/i.test(u.pathname + u.search)) {
    return { type: "video", src: u.toString() };
  }
  // GHL hosted players and anything else that already allows iframes.
  return { type: "iframe", src: u.toString() };
}
