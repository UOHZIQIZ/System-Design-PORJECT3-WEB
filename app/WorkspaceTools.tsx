"use client";
import ModalOverlay from "./ModalOverlay";
import { useEffect, useState } from "react";
import { type Item, download } from "./workspace-utils";
export default function WorkspaceTools({
  records,
  t,
  open,
  save,
  purge,
  setStatus,
}: {
  records: Item[];
  t: (s: string) => string;
  open: (x: Item) => void;
  save: (x: Item) => Promise<boolean | undefined>;
  purge: (x: Item) => Promise<void>;
  setStatus: (s: string) => void;
}) {
  const [panel, setPanel] = useState(""),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPanel("search");
      }
      if (e.key === "Escape" && !busy) setPanel("");
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [busy]);
  const visible = records.filter((x) => !x.deletedAt),
    deleted = records.filter((x) => x.deletedAt),
    results = visible
      .filter((x) =>
        [x.title, x.body, x.tags, x.summary, x.description]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
      )
      .slice(0, 50);
  async function importBackup(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw Error("Backup exceeds 10 MB");
      const data = JSON.parse(await file.text());
      if (
        data.format !== "study-studio-v1" ||
        !Array.isArray(data.records) ||
        data.records.length > 1000
      )
        throw Error("Invalid backup");
      const imported = data.records.filter(
        (x: any) =>
          x &&
          typeof x.id === "string" &&
          typeof x.title === "string" &&
          ["folder", "project", "note", "source", "task"].includes(x.kind),
      );
      if (imported.length !== data.records.length)
        throw Error("Invalid records");
      const ids = new Map(
        imported.map((x: Item) => [x.id, crypto.randomUUID()]),
      );
      for (const x of imported) {
        const n = {
          ...x,
          id: ids.get(x.id),
          project: ids.get(x.project) || "",
          folderId: ids.get(x.folderId) || "",
          deletedAt: null,
          versions: [],
          sourceIds: (x.sourceIds || [])
            .map((id: string) => ids.get(id))
            .filter(Boolean),
        };
        if (!(await save(n))) throw Error("Import interrupted");
      }
      setStatus("Backup imported as new copies");
    } catch {
      setStatus("Could not import backup. Check the file and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="workspace-tools">
        <button onClick={() => setPanel("search")}>
          ⌕ {t("Search everything")}
        </button>
        <button onClick={() => setPanel("backup")}>
          ⇅ {t("Backup & import")}
        </button>
        <button onClick={() => setPanel("trash")}>
          ♲ {t("Trash")} <small>{deleted.length}</small>
        </button>
      </div>
      {panel && (
        <ModalOverlay onClick={() => !busy && setPanel("")}>
          <section
            className="modal tools-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="close" onClick={() => setPanel("")}>
              ×
            </button>
            <h2>
              {t(
                panel === "search"
                  ? "Search everything"
                  : panel === "trash"
                    ? "Trash"
                    : "Backup & import",
              )}
            </h2>
            {panel === "search" ? (
              <>
                <input
                  className="search"
                  autoFocus
                  aria-label={t("Search everything")}
                  placeholder={t("Search titles, text and tags…")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div className="search-results">
                  {results.map((x) => (
                    <button
                      key={x.id}
                      onClick={() => {
                        open(x);
                        setPanel("");
                      }}
                    >
                      <span>
                        {t(x.kind.charAt(0).toUpperCase() + x.kind.slice(1))}
                      </span>
                      <strong>{x.title}</strong>
                      <small>
                        {(x.body || x.summary || x.description || "").slice(
                          0,
                          100,
                        )}
                      </small>
                    </button>
                  ))}
                </div>
              </>
            ) : panel === "backup" ? (
              <>
                <p>
                  {t(
                    "Export your records as JSON. Images remain links to this private site; the backup does not include image files.",
                  )}
                </p>
                <button
                  className="primary"
                  onClick={() =>
                    download(
                      "study-studio-backup.json",
                      JSON.stringify(
                        {
                          format: "study-studio-v1",
                          exportedAt: new Date().toISOString(),
                          records,
                        },
                        null,
                        2,
                      ),
                      "application/json",
                    )
                  }
                >
                  {t("Download backup")}
                </button>
                <hr />
                <p>
                  {t(
                    "Import creates new copies and keeps your existing content.",
                  )}
                </p>
                <label className="upload">
                  {t(busy ? "Importing…" : "Import JSON backup")}
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={(e) => importBackup(e.target.files?.[0])}
                  />
                </label>
              </>
            ) : (
              <>
                <p>
                  {t(
                    "Deleted items stay here until you restore or permanently delete them.",
                  )}
                </p>
                {deleted.map((x) => (
                  <div className="trash-row trash-item-with-close" key={x.id}>
                    <span>
                      {x.title}
                      <small>
                        {t(x.kind.charAt(0).toUpperCase() + x.kind.slice(1))}
                      </small>
                    </span>
                    <button
                      onClick={async () => {
                        setBusy(true);
                        const group =
                          x.kind === "project"
                            ? records.filter(
                                (y) => y.id === x.id || y.project === x.id,
                              )
                            : [x];
                        for (const y of group)
                          await save({ ...y, deletedAt: null });
                        setBusy(false);
                      }}
                      disabled={busy}
                    >
                      {t("Restore")}
                    </button>
                    <button
                      type="button"
                      className="trash-permanent-x"
                      onClick={() => purge(x)}
                      disabled={busy}
                      title={t("Delete permanently")}
                      aria-label={t("Delete permanently") + ": " + x.title}
                    >
                      ×
                    </button>
                  </div>
                ))}
                {!deleted.length && <p>{t("Trash is empty.")}</p>}
              </>
            )}
          </section>
        </ModalOverlay>
      )}
    </>
  );
}
