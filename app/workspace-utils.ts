import { mediaPath, pagesBase } from "./session";
export type Item = { id: string; kind: string; [key: string]: any };
export function download(name: string, text: string, type = "text/plain") {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url;
  a.download = name.replace(/[\\/:*?"<>|]/g, "-");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function escapeHTML(s: string) {
  return String(s || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
export function sanitizeHTML(raw: string) {
  const doc = new DOMParser().parseFromString(raw, "text/html");
  const allowed = new Set(
    "P DIV BR B STRONG I EM U S STRIKE H1 H2 H3 H4 UL OL LI BLOCKQUOTE PRE CODE TABLE THEAD TBODY TR TD TH HR IMG A SPAN FIGURE FIGCAPTION MARK SUB SUP".split(
      " ",
    ),
  );
  function clean(parent: Element) {
    for (const el of Array.from(parent.children)) {
      if (
        [
          "SCRIPT",
          "STYLE",
          "IFRAME",
          "OBJECT",
          "EMBED",
          "SVG",
          "MATH",
          "LINK",
          "META",
        ].includes(el.tagName)
      ) {
        el.remove();
        continue;
      }
      clean(el);
      if (!allowed.has(el.tagName)) {
        el.replaceWith(...Array.from(el.childNodes));
        continue;
      }
      const cite =
        el.tagName === "SPAN"
          ? readCitation(el.getAttribute("data-citation"))
          : null;
      const href = el.getAttribute("href"),
        src = el.getAttribute("src")?.replace(pagesBase + "/api/", "/api/"),
        align = (el as HTMLElement).style.textAlign,
        color = (el as HTMLElement).style.color,
        bg = (el as HTMLElement).style.backgroundColor;
      for (const a of Array.from(el.attributes)) el.removeAttribute(a.name);
      if (cite) {
        el.setAttribute("data-citation", JSON.stringify(cite));
        el.setAttribute("contenteditable", "false");
      }
      if (el.tagName === "A" && href && /^(https?:\/\/|mailto:)/i.test(href)) {
        el.setAttribute("href", href);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
      if (el.tagName === "IMG") {
        if (
          !src ||
          (!src.startsWith("/api/images?key=") &&
            !/^\/api\/collaboration\/files\?room=[0-9a-f-]{36}&file=[0-9a-f-]{36}&inline=1$/i.test(
              src,
            ))
        ) {
          el.remove();
          continue;
        }
        el.setAttribute("src", mediaPath(src));
        el.setAttribute("alt", "");
      }
      if (["left", "center", "right", "justify"].includes(align))
        (el as HTMLElement).style.textAlign = align;
      if (color) (el as HTMLElement).style.color = color;
      if (bg) (el as HTMLElement).style.backgroundColor = bg;
    }
  }
  clean(doc.body);
  return doc.body.innerHTML;
}
export function initialHTML(note: Item) {
  if (note.html) return sanitizeHTML(note.html);
  return (
    "<p>" +
    escapeHTML(note.body || "").replace(/\n/g, "<br>") +
    "</p>" +
    (note.images || [])
      .map(
        (im: any) =>
          '<figure><img src="' +
          escapeHTML(mediaPath(im.url)) +
          '"><figcaption>' +
          escapeHTML(im.caption || "") +
          "</figcaption></figure>",
      )
      .join("")
  );
}
export function plainText(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc
    .querySelectorAll("p,div,li,h1,h2,h3,blockquote,tr,figure")
    .forEach((e) => e.append("\n"));
  return doc.body.textContent || "";
}
export function reference(s: Item, style = "APA 7") {
  const author = s.author?.trim() || s.publisher?.trim() || "",
    year = s.year?.trim() || "n.d.",
    title = s.title || "",
    url = s.doi
      ? "https://doi.org/" + s.doi.replace(/^https?:\/\/(dx\.)?doi.org\//, "")
      : s.url || "";
  if (style === "BibTeX")
    return (
      "@" +
      (s.type === "book" ? "book" : s.type === "article" ? "article" : "misc") +
      "{source" +
      s.id.replace(/[^a-z0-9]/gi, "").slice(0, 12) +
      ",\n  " +
      Object.entries({
        title,
        author,
        year,
        url,
        publisher: s.publisher,
        journal: s.journal,
        volume: s.volume,
        pages: s.pages,
      })
        .filter(([, v]) => v)
        .map(([k, v]) => k + " = {" + String(v).replace(/[{}]/g, "") + "}")
        .join(",\n  ") +
      "\n}"
    );
  const lead = author ? author.replace(/\.$/, "") + ". " : "";
  if (style === "MLA 9")
    return (
      lead +
      (s.type === "book" ? title + ". " : "“" + title + ".” ") +
      (s.journal || s.publisher ? (s.journal || s.publisher) + ", " : "") +
      (year === "n.d." ? "" : year + ", ") +
      url +
      "."
    );
  if (style === "Chicago")
    return (
      lead +
      (s.type === "book" ? title + ". " : "“" + title + ".” ") +
      (s.journal || s.publisher ? (s.journal || s.publisher) + ". " : "") +
      year +
      ". " +
      url +
      "."
    );
  return (
    (author ? author.replace(/\.$/, "") + ". " : "") +
    "(" +
    year +
    "). " +
    title +
    ". " +
    (s.journal
      ? s.journal +
        (s.volume ? ", " + s.volume : "") +
        (s.issue ? "(" + s.issue + ")" : "") +
        (s.pages ? ", " + s.pages : "") +
        ". "
      : s.publisher && s.publisher !== author
        ? s.publisher + ". "
        : "") +
    url
  );
}
export function inText(s: Item, style = "APA 7") {
  const surname =
    (s.author
      ? s.author.includes(",")
        ? s.author.split(",")[0].trim()
        : s.author.trim().split(/\s+/).slice(-1)[0]
      : "") ||
    s.publisher ||
    s.title;
  return style === "MLA 9"
    ? "(" + surname + (s.pages ? " " + s.pages.split("-")[0] : "") + ")"
    : "(" + surname + ", " + (s.year || "n.d.") + ")";
}

export type CitationStyle = "MLA 9" | "APA 7";
export type CitationSnapshot = {
  id: string;
  mla: string;
  apa: string;
  mlaInline: string;
  apaInline: string;
};
export function citationStyle(value: unknown): CitationStyle {
  return value === "MLA 9" ? "MLA 9" : "APA 7";
}
export function citationSnapshot(source: Item): CitationSnapshot {
  return {
    id: source.id,
    mla: reference(source, "MLA 9").slice(0, 2000),
    apa: reference(source, "APA 7").slice(0, 2000),
    mlaInline: inText({ ...source, pages: "" }, "MLA 9").slice(0, 400),
    apaInline: inText(source, "APA 7").slice(0, 400),
  };
}
export function readCitation(raw: string | null): CitationSnapshot | null {
  if (!raw || raw.length > 6500) return null;
  try {
    const d = JSON.parse(raw);
    if (!d || typeof d.id !== "string" || !d.id || d.id.length > 180)
      return null;
    for (const k of ["mla", "apa", "mlaInline", "apaInline"])
      if (
        typeof d[k] !== "string" ||
        !d[k] ||
        d[k].length > (k.endsWith("Inline") ? 400 : 2000)
      )
        return null;
    return {
      id: d.id,
      mla: d.mla,
      apa: d.apa,
      mlaInline: d.mlaInline,
      apaInline: d.apaInline,
    };
  } catch {
    return null;
  }
}
export function bibliography(
  citations: CitationSnapshot[],
  style: CitationStyle,
) {
  const key = style === "MLA 9" ? "mla" : "apa";
  const entries = new Map<string, string>();
  for (const cite of citations)
    if (!entries.has(cite.id)) entries.set(cite.id, cite[key]);
  return [...entries.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
}
export function documentCitations(
  root: Pick<ParentNode, "querySelectorAll">,
): CitationSnapshot[] {
  return Array.from(root.querySelectorAll("span[data-citation]")).flatMap(
    (el) => {
      const cite = readCitation(el.getAttribute("data-citation"));
      return cite && el.textContent?.trim() ? [cite] : [];
    },
  );
}
