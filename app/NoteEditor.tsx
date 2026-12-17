"use client";
import { workspaceFetch, draftOwner, mediaPath } from "./session";
import { useEffect, useRef, useState } from "react";
import {
  type Item,
  download,
  escapeHTML,
  sanitizeHTML,
  initialHTML,
  plainText,
  citationStyle,
  citationSnapshot,
  readCitation,
  documentCitations,
  bibliography,
  type CitationSnapshot,
  type CitationStyle,
} from "./workspace-utils";
export default function NoteEditor({
  note,
  t,
  save,
  remove,
  setStatus,
  sources = [],
  shared,
}: {
  note: Item;
  t: (key: string) => string;
  save: (note: Item) => Promise<boolean | undefined>;
  remove: (note: Item) => Promise<void>;
  setStatus: (status: string) => void;
  sources?: Item[];
  shared?: {
    draftKey: string;
    uploadUrl: string;
    canDelete: boolean;
    onDirty: (dirty: boolean) => void;
  };
}) {
  const [editing, setEditing] = useState(false),
    [draft, setDraft] = useState<Item>(note),
    [busy, setBusy] = useState(false),
    [panel, setPanel] = useState(""),
    [find, setFind] = useState(""),
    [replacement, setReplacement] = useState(""),
    [recovery, setRecovery] = useState<any>(null),
    [comment, setComment] = useState(""),
    [link, setLink] = useState(""),
    [words, setWords] = useState(0),
    [outline, setOutline] = useState<string[]>([]),
    [font, setFont] = useState("sans");
  const editor = useRef<HTMLDivElement>(null),
    selection = useRef<Range | null>(null),
    dirty = useRef(false),
    draftKey =
      draftOwner() + ":" + (shared?.draftKey ?? "study-draft-" + note.id);
  const [citations, setCitations] = useState<CitationSnapshot[]>([]);
  const style = citationStyle(
    editing ? draft.citationStyle : note.citationStyle,
  );
  const references = bibliography(citations, style);
  const referenceHeading = t(style === "MLA 9" ? "Works Cited" : "References");
  function sync() {
    if (!editor.current) return;
    setCitations(documentCitations(editor.current));
    const text = editor.current.innerText;
    setWords(
      (
        text.match(
          /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]|[\p{L}\p{N}]+/gu,
        ) || []
      ).length,
    );
    setOutline(
      Array.from(editor.current.querySelectorAll("h1,h2,h3")).map(
        (x) => x.textContent || "",
      ),
    );
  }
  useEffect(() => {
    if (editing) return;
    if (editor.current) {
      editor.current.innerHTML = initialHTML(note);
      sync();
    }
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) setRecovery(JSON.parse(raw));
    } catch {}
  }, [note.id, note.html, note.body, editing, draftKey]);
  useEffect(() => {
    if (!editing) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editing]);
  function stash(next = draft) {
    if (!editing || !editor.current) return;
    dirty.current = true;
    shared?.onDirty(true);
    const x = {
      revision: next.revision,
      sourceIds: next.sourceIds,
      citationStyle: next.citationStyle,
      title: next.title,
      tags: next.tags,
      html: sanitizeHTML(editor.current.innerHTML),
      images: next.images,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(draftKey, JSON.stringify(x));
    } catch {}
    setStatus("Local draft saved — click Save to sync");
    sync();
  }
  function remember() {
    const s = window.getSelection();
    if (s?.rangeCount && editor.current?.contains(s.anchorNode))
      selection.current = s.getRangeAt(0).cloneRange();
  }
  function restoreSelection() {
    editor.current?.focus();
    const s = window.getSelection();
    if (selection.current && s) {
      s.removeAllRanges();
      try {
        s.addRange(selection.current);
      } catch {}
    }
  }
  function command(cmd: string, value?: string) {
    restoreSelection();
    document.execCommand(cmd, false, value);
    remember();
    stash();
  }
  function insert(html: string) {
    command("insertHTML", sanitizeHTML(html));
  }
  async function toggle(overwrite = false) {
    if (!editing) {
      setDraft({ ...note, images: [...(note.images || [])] });
      setEditing(true);
      dirty.current = false;
      setTimeout(() => editor.current?.focus(), 0);
      return;
    }
    if (!draft.title?.trim()) {
      setStatus("Please enter a name");
      return;
    }
    setBusy(true);
    try {
      const html = sanitizeHTML(editor.current?.innerHTML || "");
      const version = {
        title: note.title,
        html: initialHTML(note),
        body: note.body,
        citationStyle: note.citationStyle,
        tags: note.tags || "",
        images: note.images || [],
        savedAt: note.updatedAt || new Date().toISOString(),
      };
      const imageDoc = new DOMParser().parseFromString(html, "text/html");
      const currentImages = new Set(
        Array.from(imageDoc.querySelectorAll("img")).map((im) =>
          im.getAttribute("src"),
        ),
      );
      const updated = {
        ...note,
        revision: overwrite ? note.revision : draft.revision,
        title: draft.title.trim(),
        html,
        body: plainText(html),
        tags: draft.tags || "",
        citationStyle: style,
        sourceIds: [...new Set(documentCitations(imageDoc).map((c) => c.id))],
        images: (draft.images || []).filter((im: any) =>
          currentImages.has(mediaPath(im.url)),
        ),
        updatedAt: new Date().toISOString(),
        versions: [version, ...(note.versions || [])].slice(0, 12),
      };
      if (await save(updated)) {
        dirty.current = false;
        shared?.onDirty(false);
        setEditing(false);
        setRecovery(null);
        try {
          localStorage.removeItem(draftKey);
        } catch {}
      }
    } finally {
      setBusy(false);
    }
  }
  async function upload(files: FileList | null) {
    if (!files || !editing) return;
    setBusy(true);
    const added: any[] = [];
    try {
      for (const file of Array.from(files)) {
        const f = new FormData();
        f.append("file", file);
        const r = await workspaceFetch(shared?.uploadUrl ?? "/api/images", {
          method: "POST",
          body: f,
        });
        if (!r.ok)
          throw Error(
            t("Image upload failed. Use a JPG, PNG, WebP or GIF under 8 MB."),
          );
        const im = {
          ...((await r.json()) as { url: string }),
          caption: "",
          name: file.name,
        };
        added.push(im);
        insert(
          '<figure><img src="' +
            escapeHTML(im.url) +
            '"><figcaption>' +
            escapeHTML(t("Image caption")) +
            "</figcaption></figure><p><br></p>",
        );
      }
      const next = { ...draft, images: [...(draft.images || []), ...added] };
      setDraft(next);
      stash(next);
    } catch (e: any) {
      setStatus(e.message);
      if (added.length) {
        const next = { ...draft, images: [...(draft.images || []), ...added] };
        setDraft(next);
        stash(next);
      }
    } finally {
      setBusy(false);
    }
  }
  function replaceAll() {
    if (!find || !editor.current) return;
    const walker = document.createTreeWalker(
      editor.current,
      NodeFilter.SHOW_TEXT,
    );
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const n of nodes)
      if (!n.parentElement?.closest("span[data-citation]"))
        n.data = n.data.split(find).join(replacement);
    stash();
  }
  function changeCitationStyle(nextStyle: CitationStyle) {
    if (!editor.current) return;
    editor.current.querySelectorAll("span[data-citation]").forEach((el) => {
      const cite = readCitation(el.getAttribute("data-citation"));
      if (cite)
        el.textContent =
          nextStyle === "MLA 9" ? cite.mlaInline : cite.apaInline;
    });
    const next = { ...draft, citationStyle: nextStyle };
    setDraft(next);
    stash(next);
  }
  function insertCitation(id: string) {
    const source = sources.find((x) => x.id === id);
    if (!source) return;
    const cite = citationSnapshot(source);
    insert(
      '<span data-citation="' +
        escapeHTML(JSON.stringify(cite)) +
        '" contenteditable="false">' +
        escapeHTML(style === "MLA 9" ? cite.mlaInline : cite.apaInline) +
        "</span>&nbsp;",
    );
  }
  function exportNote(format: string) {
    const html = sanitizeHTML(editor.current?.innerHTML || initialHTML(note));
    const title = editing ? draft.title : note.title;
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const refs = bibliography(documentCitations(parsed), style);
    if (format === "html") {
      const section = refs.length
        ? "<section><h2>" +
          escapeHTML(referenceHeading) +
          "</h2>" +
          refs
            .map(
              (r) =>
                '<p style="padding-left:2em;text-indent:-2em">' +
                escapeHTML(r) +
                "</p>",
            )
            .join("") +
          "</section>"
        : "";
      download(
        title + ".html",
        '<!doctype html><meta charset="utf-8"><title>' +
          escapeHTML(title) +
          "</title><style>body{max-width:800px;margin:50px auto;font:16px/1.8 Arial}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #aaa;padding:8px}</style><h1>" +
          escapeHTML(title) +
          "</h1>" +
          html +
          section,
        "text/html",
      );
    } else
      download(
        title + ".txt",
        title +
          "\n\n" +
          plainText(html) +
          (refs.length
            ? "\n\n" + referenceHeading + "\n\n" + refs.join("\n\n")
            : ""),
      );
  }
  async function annotate() {
    if (!comment.trim()) return;
    setBusy(true);
    if (
      await save({
        ...note,
        comments: [
          ...(note.comments || []),
          {
            id: crypto.randomUUID(),
            text: comment.trim(),
            date: new Date().toISOString(),
          },
        ],
      })
    )
      setComment("");
    setBusy(false);
  }
  return (
    <div
      className={
        "editor document-editor " + (editing ? "is-editing" : "is-reading")
      }
    >
      <div className="editor-top">
        <small>{t(editing ? "NOTE EDITOR" : "NOTE")}</small>
        <button onClick={() => setPanel(panel === "outline" ? "" : "outline")}>
          {t("Outline")}
        </button>
        <button
          onClick={() => setPanel(panel === "comments" ? "" : "comments")}
        >
          {t("Annotations")}
        </button>
        <button
          disabled={editing}
          onClick={() => setPanel(panel === "history" ? "" : "history")}
        >
          {t("History")}
        </button>
        {(!shared || shared.canDelete) && (
          <button disabled={busy} onClick={() => remove(note)}>
            {t("Delete")}
          </button>
        )}
        <button
          className="primary edit-save-button"
          disabled={busy}
          onClick={() => toggle()}
        >
          {t(busy ? "Saving…" : editing ? "Save" : "Edit")}
        </button>
      </div>
      {!editing && recovery && (
        <div className="draft-banner">
          {t("A local draft is available.")}{" "}
          <button
            onClick={() => {
              setDraft({ ...note, ...recovery });
              setEditing(true);
              if (editor.current)
                editor.current.innerHTML = sanitizeHTML(recovery.html || "");
              dirty.current = true;
              shared?.onDirty(true);
              sync();
            }}
          >
            {t("Restore draft")}
          </button>
          <button
            onClick={() => {
              localStorage.removeItem(draftKey);
              setRecovery(null);
            }}
          >
            {t("Discard draft")}
          </button>
        </div>
      )}
      {shared && editing && draft.revision !== note.revision && (
        <div className="draft-banner" role="status">
          {t("A teammate saved a newer version. Your draft is still here.")}
          <button
            onClick={() => {
              stash();
              setEditing(false);
              shared.onDirty(false);
            }}
          >
            {t("View latest version")}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              if (confirm(t("Replace the shared version with your draft?")))
                void toggle(true);
            }}
          >
            {t("Save my version")}
          </button>
        </div>
      )}
      <div className="doc-actions">
        <span>
          {words} {t("words")} · {Math.max(1, Math.ceil(words / 200))}{" "}
          {t("min read")}
        </span>
        <div>
          <button onClick={() => exportNote("html")}>↓ HTML</button>
          <button onClick={() => exportNote("text")}>↓ TXT</button>
          <button
            onClick={() => {
              setPanel("");
              setTimeout(() => window.print(), 0);
            }}
          >
            {t("Print / PDF")}
          </button>
          {!shared && (
            <button
              disabled={editing || busy}
              onClick={() =>
                save({
                  ...note,
                  id: crypto.randomUUID(),
                  title: note.title + " — " + t("Copy"),
                  versions: [],
                })
              }
            >
              {t("Duplicate")}
            </button>
          )}
        </div>
      </div>
      {editing ? (
        <input
          className="note-title"
          aria-label={t("Note title")}
          value={draft.title}
          disabled={busy}
          onChange={(e) => {
            const n = { ...draft, title: e.target.value };
            setDraft(n);
            stash(n);
          }}
        />
      ) : (
        <h2 className="note-read-title">{note.title}</h2>
      )}
      {editing ? (
        <input
          className="tag-input"
          aria-label={t("Tags")}
          placeholder={t("Tags, separated by commas")}
          value={draft.tags || ""}
          onChange={(e) => {
            const n = { ...draft, tags: e.target.value };
            setDraft(n);
            stash(n);
          }}
        />
      ) : (
        <div className="tag-list">
          {(note.tags || "")
            .split(",")
            .filter(Boolean)
            .map((x: string) => (
              <span key={x}>{x.trim()}</span>
            ))}
        </div>
      )}
      {editing && (
        <>
          <div
            className="format-toolbar"
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).tagName === "BUTTON")
                e.preventDefault();
            }}
          >
            <select
              aria-label={t("Text style")}
              defaultValue="p"
              onChange={(e) => command("formatBlock", e.target.value)}
            >
              <option value="p">{t("Paragraph")}</option>
              <option value="h1">{t("Heading")} 1</option>
              <option value="h2">{t("Heading")} 2</option>
              <option value="h3">{t("Heading")} 3</option>
              <option value="blockquote">{t("Quote")}</option>
              <option value="pre">{t("Code")}</option>
            </select>
            {[
              ["bold", "B", "Bold"],
              ["italic", "I", "Italic"],
              ["underline", "U", "Underline"],
              ["strikeThrough", "S", "Strikethrough"],
              ["insertUnorderedList", "•≡", "Bullet list"],
              ["insertOrderedList", "1.", "Numbered list"],
              ["justifyLeft", "≡", "Align left"],
              ["justifyCenter", "☰", "Align center"],
              ["justifyRight", "≡", "Align right"],
              ["undo", "↶", "Undo"],
              ["redo", "↷", "Redo"],
              ["removeFormat", "Tx", "Clear formatting"],
            ].map(([cmd, label, title]) => (
              <button
                key={cmd}
                aria-label={t(title)}
                title={t(title)}
                onClick={() => command(cmd)}
              >
                {label}
              </button>
            ))}
            <label className="color-picker" title={t("Text color")}>
              A
              <input
                type="color"
                aria-label={t("Text color")}
                defaultValue="#29382e"
                onChange={(e) => command("foreColor", e.target.value)}
              />
            </label>
            <button
              onClick={() => command("hiliteColor", "#fff1a8")}
              title={t("Highlight")}
            >
              ▰
            </button>
            <button onClick={() => setPanel(panel === "link" ? "" : "link")}>
              {t("Link")}
            </button>
            <button
              onClick={() =>
                insert(
                  "<table><tbody>" +
                    Array.from(
                      { length: 3 },
                      () => "<tr><td>…</td><td>…</td><td>…</td></tr>",
                    ).join("") +
                    "</tbody></table><p><br></p>",
                )
              }
            >
              {t("Table")}
            </button>
            <button onClick={() => insert("<hr><p><br></p>")}>
              {t("Divider")}
            </button>
            <label className="inline-upload">
              {t("Image")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                disabled={busy}
                onChange={(e) => {
                  upload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <label className="inline-upload">
              {t("Import text")}
              <input
                type="file"
                accept=".txt,.md,.html,.htm"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 1024 * 1024) {
                    setStatus("Text files must be under 1 MB");
                    return;
                  }
                  const text = await file.text();
                  insert(
                    /\.html?$/i.test(file.name)
                      ? text
                      : "<p>" +
                          escapeHTML(text).replace(/\n/g, "<br>") +
                          "</p>",
                  );
                  e.target.value = "";
                }}
              />
            </label>
            <button onClick={() => setPanel(panel === "find" ? "" : "find")}>
              {t("Find & replace")}
            </button>
            <select
              aria-label={t("Citation style")}
              value={style}
              onChange={(e) =>
                changeCitationStyle(citationStyle(e.target.value))
              }
            >
              <option>APA 7</option>
              <option>MLA 9</option>
            </select>
            <select
              aria-label={t("Insert citation")}
              value=""
              onChange={(e) => insertCitation(e.target.value)}
            >
              <option value="">{t("Insert citation")}</option>
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <p className="editor-tip">
            {t(
              "Place the cursor anywhere to insert an image or table. Image captions can be edited directly.",
            )}
          </p>
        </>
      )}
      {panel === "find" && editing && (
        <div className="inline-panel">
          <input
            aria-label={t("Find")}
            placeholder={t("Find")}
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          <input
            aria-label={t("Replace with")}
            placeholder={t("Replace with")}
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
          />
          <button onClick={replaceAll}>{t("Replace all")}</button>
        </div>
      )}
      {panel === "link" && editing && (
        <div className="inline-panel">
          <input
            aria-label={t("URL")}
            placeholder="https://"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <button
            onClick={() => {
              if (/^https?:\/\//i.test(link)) {
                restoreSelection();
                const selected = window.getSelection()?.toString();
                if (selected) command("createLink", link);
                else
                  insert(
                    '<a href="' +
                      escapeHTML(link) +
                      '">' +
                      escapeHTML(link) +
                      "</a>",
                  );
                setLink("");
                setPanel("");
              } else setStatus("Please use an https:// or http:// link");
            }}
          >
            {t("Insert link")}
          </button>
        </div>
      )}
      {panel === "outline" && (
        <div className="inline-panel outline-panel">
          <strong>{t("Outline")}</strong>
          {outline.length ? (
            outline.map((heading, i) => (
              <button
                key={i}
                onClick={() =>
                  editor.current
                    ?.querySelectorAll("h1,h2,h3")
                    [i]?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              >
                {heading}
              </button>
            ))
          ) : (
            <p>{t("Add headings to build an outline.")}</p>
          )}
        </div>
      )}
      {panel === "history" && (
        <div className="inline-panel history-panel">
          <strong>{t("Saved versions")}</strong>
          {!(note.versions || []).length && (
            <p>{t("Versions appear after you save an edit.")}</p>
          )}
          {(note.versions || []).map((v: any, i: number) => (
            <div key={i}>
              <span>
                {new Date(v.savedAt).toLocaleString()} · {v.title}
              </span>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const previous = {
                    title: note.title,
                    html: initialHTML(note),
                    body: note.body,
                    citationStyle: note.citationStyle,
                    tags: note.tags,
                    images: note.images,
                    savedAt: new Date().toISOString(),
                  };
                  if (
                    await save({
                      ...note,
                      ...v,
                      html: v.html,
                      versions: [previous, ...note.versions].slice(0, 12),
                      updatedAt: new Date().toISOString(),
                    })
                  )
                    setPanel("");
                  setBusy(false);
                }}
              >
                {t("Restore version")}
              </button>
            </div>
          ))}
        </div>
      )}
      {panel === "comments" && (
        <div className="inline-panel annotation-panel">
          <strong>
            {t(shared ? "Shared annotations" : "Private annotations")}
          </strong>
          {(note.comments || []).map((c: any) => (
            <div key={c.id}>
              <p>{c.text}</p>
              <small>{new Date(c.date).toLocaleString()}</small>
              <button
                disabled={editing || busy}
                onClick={() =>
                  save({
                    ...note,
                    comments: note.comments.filter((x: any) => x.id !== c.id),
                  })
                }
              >
                {t("Delete")}
              </button>
            </div>
          ))}
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t("Add a reflection or teacher feedback…")}
          />
          <button
            disabled={editing || busy || !comment.trim()}
            onClick={annotate}
          >
            {t("Add annotation")}
          </button>
          {editing && (
            <small>{t("Save your document before adding annotations.")}</small>
          )}
        </div>
      )}
      <div
        ref={editor}
        className={"rich-document font-" + font}
        role={editing ? "textbox" : "article"}
        aria-label={t("Note content")}
        aria-multiline={editing ? true : undefined}
        contentEditable={editing && !busy}
        suppressContentEditableWarning
        onInput={() => stash()}
        onMouseUp={remember}
        onKeyUp={remember}
        onPaste={(e) => {
          if (editing) {
            e.preventDefault();
            command("insertText", e.clipboardData.getData("text/plain"));
          }
        }}
        onKeyDown={(e) => {
          if (
            editing &&
            (e.ctrlKey || e.metaKey) &&
            e.key.toLowerCase() === "s"
          ) {
            e.preventDefault();
            toggle();
          }
        }}
      />{" "}
      {references.length > 0 && (
        <section className="note-bibliography">
          <header>
            <h3>
              {referenceHeading} <small>{style}</small>
            </h3>
            <button
              className="bibliography-copy"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    referenceHeading + "\n\n" + references.join("\n\n"),
                  );
                  setStatus("Bibliography copied");
                } catch {
                  setStatus("Could not copy bibliography");
                }
              }}
            >
              {t("Copy bibliography")}
            </button>
          </header>
          {references.map((entry, i) => (
            <p key={i}>{entry}</p>
          ))}
        </section>
      )}
      <div className="document-bottom">
        <span>
          {editing
            ? t(
                "Local drafts are saved on this device. Use Save for cloud storage.",
              )
            : t("Click Edit to make changes.")}
        </span>
        <select
          aria-label={t("Reading font")}
          value={font}
          onChange={(e) => setFont(e.target.value)}
        >
          <option value="sans">Sans serif</option>
          <option value="serif">Serif</option>
          <option value="mono">Monospace</option>
        </select>
      </div>
    </div>
  );
}
