"use client";
import ModalOverlay from "./ModalOverlay";
import { projectColors } from "./ProjectDeadlines";
import { useEffect, useState } from "react";
type Item = { id: string; kind: string; [key: string]: any };
type Props = {
  items: Item[];
  selected: string;
  t: (s: string) => string;
  save: (x: Item) => Promise<boolean | undefined>;
  remove: (x: Item) => Promise<void>;
  open: (x: Item) => void;
  home: () => void;
  newProject: () => void;
};
function Trash() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
    </svg>
  );
}
export default function WorkspaceTree({
  items,
  selected,
  t,
  save,
  remove,
  open,
  home,
  newProject,
}: Props) {
  const [menu, setMenu] = useState(""),
    [collapsed, setCollapsed] = useState<string[]>([]),
    [dialog, setDialog] = useState<{ mode: string; item?: Item } | null>(null),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const folders = items.filter((x) => x.kind === "folder"),
    projects = items.filter((x) => x.kind === "project");
  const sort = (a: Item, b: Item) =>
    Number(!!b.pinned) - Number(!!a.pinned) ||
    (a.title || "").localeCompare(b.title || "");
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu("");
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);
  function toggle(id: string) {
    setCollapsed((a) =>
      a.includes(id) ? a.filter((x) => x !== id) : [...a, id],
    );
  }
  function edit(mode: string, item?: Item) {
    setMenu("");
    setError("");
    setDialog({ mode, item });
  }
  async function detach(item: Item) {
    setMenu("");
    await save({
      ...item,
      project: "",
      folderId:
        item.folderId ||
        items.find((x) => x.id === item.project)?.folderId ||
        "",
    });
  }
  function row(item: Item, level = 0) {
    const children =
      item.kind === "folder"
        ? items.filter(
            (x) =>
              x.folderId === item.id &&
              (x.kind === "project" ||
                (!x.project && ["note", "source"].includes(x.kind))),
          )
        : item.kind === "project"
          ? items.filter(
              (x) =>
                x.project === item.id && ["note", "source"].includes(x.kind),
            )
          : [];
    const expandable = item.kind === "folder" || item.kind === "project";
    const expanded = !collapsed.includes(item.id);
    return (
      <div key={item.id} className="tree-branch">
        <div
          className={
            "tree-row " + (selected === item.id ? "tree-selected" : "")
          }
          style={{ paddingLeft: 6 + level * 13 }}
        >
          <button
            className="tree-chevron"
            aria-label={
              t(expandable ? (expanded ? "Collapse" : "Expand") : "Open") +
              " " +
              item.title
            }
            aria-expanded={expandable ? expanded : undefined}
            onClick={() => (expandable ? toggle(item.id) : open(item))}
          >
            {expandable ? (
              expanded ? (
                "⌄"
              ) : (
                "›"
              )
            ) : (
              <span className="file-dot">·</span>
            )}
          </button>
          <button
            className="tree-name"
            title={item.title}
            onClick={() =>
              item.kind === "folder" ? toggle(item.id) : open(item)
            }
          >
            <span className="tree-icon" aria-hidden="true">
              {item.kind === "project" ? (
                <span
                  className="project-color-dot"
                  style={{
                    backgroundColor: Object.hasOwn(projectColors, item.tagColor)
                      ? projectColors[
                          item.tagColor as keyof typeof projectColors
                        ]
                      : undefined,
                  }}
                />
              ) : item.kind === "folder" ? (
                "▱"
              ) : item.kind === "note" ? (
                "▤"
              ) : (
                "↗"
              )}
            </span>
            <span>{item.title}</span>
            {item.pinned && (
              <span className="pin-marker" title={t("Pinned")}>
                ◆
              </span>
            )}
          </button>
          <button
            className="tree-trash"
            title={t("Delete") + " " + item.title}
            aria-label={t("Delete") + " " + item.title}
            onClick={() => remove(item)}
          >
            <Trash />
          </button>
          <button
            className="tree-more"
            title={t("More actions")}
            aria-label={t("More actions") + " " + item.title}
            aria-expanded={menu === item.id}
            onClick={(e) => {
              e.stopPropagation();
              setMenu(menu === item.id ? "" : item.id);
            }}
          >
            ⋯
          </button>
          {menu === item.id && (
            <div
              className="item-menu"
              role="menu"
              onClick={(e) => e.stopPropagation()}
            >
              <button role="menuitem" onClick={() => edit("rename", item)}>
                ✎ {t("Rename")}
              </button>
              <button
                role="menuitem"
                onClick={async () => {
                  setMenu("");
                  await save({ ...item, pinned: !item.pinned });
                }}
              >
                ◆ {t(item.pinned ? "Unpin" : "Pin to top")}
              </button>
              {item.kind !== "folder" && (
                <button role="menuitem" onClick={() => edit("move", item)}>
                  ↪ {t("Move to…")}
                </button>
              )}
              {item.project && (
                <button role="menuitem" onClick={() => detach(item)}>
                  ↗ {t("Remove from project")}
                </button>
              )}
              {item.kind === "project" && item.folderId && (
                <button
                  role="menuitem"
                  onClick={async () => {
                    setMenu("");
                    await save({ ...item, folderId: "" });
                  }}
                >
                  ↗ {t("Remove from folder")}
                </button>
              )}
              <button
                role="menuitem"
                className="danger"
                onClick={() => {
                  setMenu("");
                  remove(item);
                }}
              >
                <Trash /> {t("Delete")}
              </button>
            </div>
          )}
        </div>
        {expanded && children.sort(sort).map((x) => row(x, level + 1))}
        {expanded && item.kind === "folder" && !children.length && (
          <div className="tree-empty">{t("Move projects or notes here")}</div>
        )}
      </div>
    );
  }
  return (
    <>
      <div className="workspace-label">{t("YOUR WORKSPACE")}</div>
      <button className="nav selected" onClick={home}>
        ▦ &nbsp; {t("Projects")} <span>{projects.length}</span>
      </button>
      <div className="side-heading">
        {t("MY PROJECTS")}
        <button aria-label={t("Add project")} onClick={newProject}>
          ＋
        </button>
      </div>
      <div className="tree-scroll">
        {folders.sort(sort).map((x) => row(x))}
        {projects
          .filter(
            (x) => !x.folderId || !folders.some((f) => f.id === x.folderId),
          )
          .sort(sort)
          .map((x) => row(x))}
        <button
          className="tree-section"
          onClick={() => open({ id: "__loose__", kind: "project" })}
        >
          {t("Outside projects")}{" "}
          <span>
            {
              items.filter(
                (x) => ["note", "source"].includes(x.kind) && !x.project,
              ).length
            }
          </span>
        </button>
        {items
          .filter(
            (x) =>
              ["note", "source"].includes(x.kind) &&
              !x.project &&
              (!x.folderId || !folders.some((f) => f.id === x.folderId)),
          )
          .sort(sort)
          .map((x) => row(x))}
      </div>
      <div className="tree-create">
        <button onClick={newProject}>＋ {t("New project")}</button>
        <button onClick={() => edit("folder")}>
          ▱ {t("New course folder")}
        </button>
      </div>
      {dialog && (
        <ModalOverlay onClick={() => !pending && setDialog(null)}>
          <form
            className="modal tree-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="organize-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setPending(true);
              setError("");
              let item: Item;
              if (dialog.mode === "folder")
                item = {
                  id: crypto.randomUUID(),
                  kind: "folder",
                  title: String(f.get("title")).trim(),
                };
              else if (dialog.mode === "rename")
                item = {
                  ...dialog.item!,
                  title: String(f.get("title")).trim(),
                };
              else {
                const [kind, ...parts] = String(f.get("destination")).split(
                  ":",
                );
                const id = parts.join(":");
                item = {
                  ...dialog.item!,
                  project: kind === "project" ? id : "",
                  folderId: kind === "folder" ? id : "",
                };
                if (item.kind === "project") delete item.project;
              }
              if (
                (dialog.mode === "rename" || dialog.mode === "folder") &&
                !item.title
              ) {
                setError(t("Please enter a name"));
                setPending(false);
                return;
              }
              const ok = await save(item);
              setPending(false);
              if (ok) {
                setDialog(null);
                if (
                  dialog.mode === "move" &&
                  ["note", "source"].includes(item.kind)
                )
                  open(item);
              } else setError(t("Could not save. Please try again."));
            }}
          >
            <button
              type="button"
              className="close"
              aria-label={t("Close")}
              disabled={pending}
              onClick={() => setDialog(null)}
            >
              ×
            </button>
            <div className="eyebrow">RESEARCH</div>
            <h2 id="organize-title">
              {t(
                dialog.mode === "folder"
                  ? "New course folder"
                  : dialog.mode === "rename"
                    ? "Rename"
                    : "Move to…",
              )}
            </h2>
            {dialog.mode === "move" ? (
              <>
                <p className="move-description">{dialog.item?.title}</p>
                <label>
                  {t("Destination")}
                  <select
                    name="destination"
                    defaultValue={
                      dialog.item?.project
                        ? "project:" + dialog.item.project
                        : dialog.item?.folderId
                          ? "folder:" + dialog.item.folderId
                          : "root:"
                    }
                  >
                    <option value="root:">{t("Outside projects")}</option>
                    {folders.sort(sort).map((f) => (
                      <option key={f.id} value={"folder:" + f.id}>
                        {t("Course folder")}: {f.title}
                      </option>
                    ))}
                    {dialog.item?.kind !== "project" &&
                      projects.sort(sort).map((p) => (
                        <option key={p.id} value={"project:" + p.id}>
                          {t("Project")}: {p.title}
                        </option>
                      ))}
                  </select>
                </label>
                <p className="language-hint">
                  {t("Moving keeps your content and images intact.")}
                </p>
              </>
            ) : (
              <label>
                {t("Name")}
                <input
                  autoFocus
                  name="title"
                  required
                  maxLength={180}
                  defaultValue={dialog.item?.title || ""}
                  placeholder={
                    dialog.mode === "folder"
                      ? t("For example: System Design")
                      : ""
                  }
                />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={pending}>
              {t(
                pending ? "Saving…" : dialog.mode === "move" ? "Move" : "Save",
              )}
            </button>
          </form>
        </ModalOverlay>
      )}
    </>
  );
}
