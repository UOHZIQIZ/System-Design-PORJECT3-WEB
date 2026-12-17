"use client";
import { workspaceFetch } from "./session";
import ModalOverlay from "./ModalOverlay";
import { useState } from "react";
import { type Item, reference, inText, download } from "./workspace-utils";
export default function SourceManager({
  sources,
  project,
  t,
  save,
  remove,
  setStatus,
}: {
  sources: Item[];
  project: string;
  t: (s: string) => string;
  save: (x: Item) => Promise<boolean | undefined>;
  remove: (x: Item) => Promise<void>;
  setStatus: (s: string) => void;
}) {
  const [style, setStyle] = useState("APA 7"),
    [query, setQuery] = useState(""),
    [edit, setEdit] = useState<Item | null>(null),
    [busy, setBusy] = useState(false),
    [kind, setKind] = useState("all"),
    [lookupBusy, setLookupBusy] = useState(false),
    [lookupMessage, setLookupMessage] = useState("");
  const sorted = sources
    .filter(
      (s) =>
        (kind === "all" || s.type === kind) &&
        [s.title, s.author, s.tags, s.summary]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => (a.author || a.title).localeCompare(b.author || b.title));
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Reference copied");
    } catch {
      setStatus("Select and copy the reference above");
    }
  }
  async function lookup(form: HTMLFormElement | null) {
    if (!form || lookupBusy) return;
    const field = (name: string) =>
      form.elements.namedItem(name) as
        HTMLInputElement | HTMLSelectElement | null;
    const doi = field("doi")?.value.trim();
    if (!doi) {
      setLookupMessage("Enter a DOI first");
      return;
    }
    setLookupBusy(true);
    setLookupMessage("");
    try {
      const r = await workspaceFetch(
        "/api/citations/doi?doi=" + encodeURIComponent(doi),
      );
      if (!r.ok) {
        setLookupMessage(
          r.status === 400
            ? "Enter a valid DOI"
            : r.status === 404
              ? "DOI not found in Crossref"
              : "Lookup unavailable. You can still enter details manually.",
        );
        return;
      }
      const data = (await r.json()) as Record<string, string>;
      if (!form.isConnected) return;
      const blankTitle = !field("title")?.value.trim();
      for (const [key, value] of Object.entries(data)) {
        const el = field(key);
        if (
          el &&
          value &&
          (key === "doi" || (key === "type" && blankTitle) || !el.value.trim())
        )
          el.value = value;
      }
      setLookupMessage("Details filled from Crossref. Review before saving.");
    } catch {
      setLookupMessage(
        "Lookup unavailable. You can still enter details manually.",
      );
    } finally {
      setLookupBusy(false);
    }
  }

  return (
    <section className="reference-manager">
      <div className="section-title">
        <div>
          <h2>{t("Your research library")}</h2>
          <p>{t("Keep the source with the idea.")}</p>
        </div>
        <button
          className="primary"
          onClick={() => {
            setLookupMessage("");
            setEdit({
              id: crypto.randomUUID(),
              kind: "source",
              project,
              title: "",
              type: "website",
            });
          }}
        >
          ＋ {t("Add source")}
        </button>
      </div>
      <div className="reference-toolbar">
        <label>
          {t("Citation style")}
          <select
            aria-label={t("Citation style")}
            value={style}
            onChange={(e) => setStyle(e.target.value)}
          >
            {["APA 7", "MLA 9", "Chicago", "BibTeX"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <button
          onClick={() =>
            copy(sorted.map((s) => reference(s, style)).join("\n\n"))
          }
        >
          {t("Copy bibliography")}
        </button>
        <button
          onClick={() =>
            download(
              "bibliography." + (style === "BibTeX" ? "bib" : "txt"),
              sorted.map((s) => reference(s, style)).join("\n\n"),
            )
          }
        >
          ↓ {t("Export references")}
        </button>
      </div>
      <div className="reference-search">
        <input
          className="search"
          placeholder={t("Search sources, authors or tags…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label={t("Source type")}
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {["all", "website", "book", "article", "video"].map((x) => (
            <option key={x} value={x}>
              {t(
                x === "all"
                  ? "All types"
                  : x.charAt(0).toUpperCase() + x.slice(1),
              )}
            </option>
          ))}
        </select>
      </div>
      <p className="reference-notice">
        {t(
          "Citation templates support common sources. Check missing fields and formatting before submission.",
        )}
      </p>
      {sorted.map((s) => (
        <div className="source-card" key={s.id}>
          <div className="source-card-heading">
            <small>
              {t(
                s.type
                  ? s.type.charAt(0).toUpperCase() + s.type.slice(1)
                  : "Website",
              )}
            </small>
            {sources.some(
              (x) =>
                x.id !== s.id &&
                ((s.doi && x.doi === s.doi) || (s.url && x.url === s.url)),
            ) && (
              <span className="duplicate-warning">
                {t("Possible duplicate")}
              </span>
            )}
          </div>
          <h3>{s.title}</h3>
          <div className="tag-list">
            {(s.tags || "")
              .split(",")
              .filter(Boolean)
              .map((x: string) => (
                <span key={x}>{x}</span>
              ))}
          </div>
          <p>{s.summary}</p>
          <blockquote>{reference(s, style)}</blockquote>
          <div>
            {(s.url || s.doi) && (
              <a
                href={
                  s.doi
                    ? "https://doi.org/" +
                      s.doi.replace(/^https?:\/\/(dx\.)?doi.org\//, "")
                    : s.url
                }
                target="_blank"
                rel="noreferrer"
              >
                {t("Open source ↗")}
              </a>
            )}
            <button onClick={() => copy(reference(s, style))}>
              {t("Copy reference")}
            </button>
            {style !== "BibTeX" && (
              <button onClick={() => copy(inText(s, style))}>
                {t("Copy in-text citation")}
              </button>
            )}
            <button
              onClick={() => {
                setLookupMessage("");
                setEdit(s);
              }}
            >
              {t("Edit")}
            </button>
            <button onClick={() => remove(s)}>{t("Delete")}</button>
          </div>
        </div>
      ))}
      {!sorted.length && (
        <div className="empty">
          <h3>{t("Keep the source with the idea.")}</h3>
          <p>{t("Add an article, website, book or Google document link.")}</p>
        </div>
      )}
      {edit && (
        <ModalOverlay>
          <form
            className="modal source-modal"
            onSubmit={async (e) => {
              e.preventDefault();
              const x = {
                ...edit,
                ...Object.fromEntries(new FormData(e.currentTarget).entries()),
              };
              if (x.url && !/^https?:\/\//i.test(x.url)) {
                setStatus("Please use an https:// or http:// link");
                return;
              }
              setBusy(true);
              if (await save(x)) setEdit(null);
              setBusy(false);
            }}
          >
            <button
              type="button"
              className="close"
              onClick={() => setEdit(null)}
            >
              ×
            </button>
            <h2>{t("Source details")}</h2>
            <div className="reference-toolbar">
              <label htmlFor="source-doi">
                {t("DOI")}
                <input
                  id="source-doi"
                  name="doi"
                  placeholder="10.1234/example"
                  defaultValue={edit.doi || ""}
                />
              </label>
              <button
                type="button"
                disabled={lookupBusy}
                onClick={(e) => lookup(e.currentTarget.form)}
              >
                {t(lookupBusy ? "Looking up DOI…" : "Look up DOI")}
              </button>
            </div>
            <p className="reference-notice" role="status">
              {lookupMessage
                ? t(lookupMessage)
                : t("Paste a DOI or doi.org link to fill missing fields.")}
            </p>
            <label>
              {t("Source type")}
              <select name="type" defaultValue={edit.type || "website"}>
                {["website", "book", "article", "video"].map((x) => (
                  <option key={x} value={x}>
                    {t(x.charAt(0).toUpperCase() + x.slice(1))}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Title")}
              <input required name="title" defaultValue={edit.title} />
            </label>
            <div className="form-grid">
              {[
                ["author", "Author"],
                ["year", "Year"],
                ["publisher", "Publisher"],
                ["url", "Source URL"],
                ["journal", "Journal"],
                ["volume", "Volume"],
                ["issue", "Issue"],
                ["pages", "Pages"],
                ["edition", "Edition"],
                ["accessed", "Access date"],
                ["tags", "Tags"],
              ].map(([key, label]) => (
                <label key={key}>
                  {t(label)}
                  <input
                    name={key}
                    type={
                      key === "url"
                        ? "url"
                        : key === "accessed"
                          ? "date"
                          : "text"
                    }
                    defaultValue={edit[key] || ""}
                  />
                </label>
              ))}
            </div>
            <label>
              {t("Your notes")}
              <textarea name="summary" defaultValue={edit.summary || ""} />
            </label>
            <button className="primary" disabled={busy || lookupBusy}>
              {t(busy ? "Saving…" : "Save source")}
            </button>
          </form>
        </ModalOverlay>
      )}
    </section>
  );
}
