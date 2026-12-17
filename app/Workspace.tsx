"use client";
import Brand from "./Brand";
import { workspaceFetch, setAccount, apiFetch, clientPath, isPages, pageAccount } from "./session";
import ModalOverlay from "./ModalOverlay";
import { useEffect, useState } from "react";
import Collaboration from "./Collaboration";
import WorkspaceTree from "./WorkspaceTree";
import NoteEditor from "./NoteEditor";
import NoteTemplatePicker from "./NoteTemplatePicker";
import { noteTemplateContent } from "./note-templates";
import TaskBoard from "./TaskBoard";
import ProjectDeadlines, { projectColors } from "./ProjectDeadlines";
import SourceManager from "./SourceManager";
import WorkspaceTools from "./WorkspaceTools";
import { type Language } from "./translations";
type Item = { id: string; kind: string; [key: string]: any };
export default function Home() {
  const [user, setUser] = useState<{ id: string; username: string } | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let current = "";
    async function check() {
      try {
        const r = await apiFetch("/api/session");
        if (!active) return;
        if (r.status === 401) {
          location.replace(clientPath("/login?error=expired&return_to=" + encodeURIComponent("/" + location.search)));
          return;
        }
        if (!r.ok) throw Error();
        const data = (await r.json()) as { id: string; username: string };
        if (!active) return;
        if (!data.id || !data.username) throw Error();
        if (current && current !== data.id) {
          location.reload();
          return;
        }
        if (!current) {
          current = data.id;
          setAccount(current);
          setUser(data);
        }
      } catch {
        if (active && !current) setFailed(true);
      }
    }
    function resume(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    check();
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", resume);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", resume);
    };
  }, []);
  if (!user)
    return (
      <div className="opening" role="status">
        {failed ? (
          <button onClick={() => location.reload()}>
            Unable to open your workspace. Try again
          </button>
        ) : (
          "Opening Research…"
        )}
      </div>
    );
  return <Workspace username={user.username} />;
}
function Workspace({ username }: { username: string }) {
  const language: Language = "en";
  const [settings, setSettings] = useState(false);
  const t = (key: string) => key;
  useEffect(() => {
    if (!settings) return;
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") setSettings(false);
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [settings]);

  const [collab, setCollab] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("room");
    if (id) setCollab(id);
    else if (new URLSearchParams(location.search).has("collaboration"))
      setCollab("");
  }, []);
  function navigateCollaboration(room: string | null) {
    const url = new URL(location.href);
    url.searchParams.delete("invite");
    url.searchParams.delete("room");
    url.searchParams.delete("collaboration");
    if (room) url.searchParams.set("room", room);
    else if (room === "") url.searchParams.set("collaboration", "1");
    history.replaceState(null, "", url);
    setCollab(room);
  }
  function openRoom(id: string) {
    navigateCollaboration(id);
  }
  function closeRoom() {
    navigateCollaboration(collab ? "" : null);
  }
  const [colorFilter, setColorFilter] = useState("all");
  const [noteTemplate, setNoteTemplate] = useState("blank");
  const [records, setItems] = useState<Item[]>([]),
    [pid, setPid] = useState(""),
    [tab, setTab] = useState("notes"),
    [active, setActive] = useState(""),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState("Loading workspace…"),
    [modal, setModal] = useState(""),
    [busy, setBusy] = useState(false);
  const items = records.filter((x) => !x.deletedAt);
  const projects = items.filter((x) => x.kind === "project"),
    project =
      pid === "__loose__"
        ? {
            id: "__loose__",
            kind: "project",
            title: t("Outside projects"),
            description: t("Notes and sources outside projects"),
            due: "",
          }
        : projects.find((x) => x.id === pid),
    notes = items.filter(
      (x) =>
        x.kind === "note" &&
        (pid === "__loose__" ? !x.project : x.project === pid),
    ),
    sources = items.filter(
      (x) =>
        x.kind === "source" &&
        (pid === "__loose__" ? !x.project : x.project === pid),
    ),
    note = notes.find((x) => x.id === active),
    tasks = items.filter(
      (x) =>
        x.kind === "task" &&
        (pid === "__loose__" ? !x.project : x.project === pid),
    );
  useEffect(() => {
    workspaceFetch("/api/records")
      .then(async (r) => {
        if (!r.ok)
          throw Error("Please refresh and sign in to open your workspace.");
        return r.json() as Promise<Item[]>;
      })
      .then((d) => {
        setItems(d);
        setStatus("All changes saved");
      })
      .catch((e) => setStatus(e.message));
  }, []);
  async function save(x: Item) {
    setBusy(true);
    setStatus("Saving…");
    try {
      const r = await workspaceFetch("/api/records", {
        method: records.some((y) => y.id === x.id) ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...x, updatedAt: new Date().toISOString() }),
      });
      if (!r.ok) throw Error("Could not save. Please try again.");
      setItems((a) => [...a.filter((y) => y.id !== x.id), x]);
      setStatus("All changes saved");
      return true;
    } catch (e: any) {
      setStatus(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function remove(x: Item) {
    if (x.kind === "folder") {
      for (const child of items.filter((y) => y.folderId === x.id)) {
        if (!(await save({ ...child, folderId: "" }))) return;
      }
    }
    const targets =
      x.kind === "project"
        ? items.filter((y) => y.id === x.id || y.project === x.id)
        : [x];
    for (const y of targets) {
      if (!(await save({ ...y, deletedAt: new Date().toISOString() }))) return;
    }
    if (x.kind === "project") setPid("");
    if (x.id === active) setActive("");
    setStatus("Moved to Trash");
  }
  async function purge(x: Item) {
    if (
      !confirm(
        t(
          "Permanently delete this item and its contents? This cannot be undone.",
        ),
      )
    )
      return;
    const targets =
      x.kind === "project"
        ? records.filter((y) => y.id === x.id || y.project === x.id)
        : [x];
    try {
      for (const y of targets) {
        const r = await workspaceFetch("/api/records", {
          method: "DELETE",
          body: JSON.stringify({ id: y.id }),
        });
        if (!r.ok) throw Error();
      }
      setItems((a) => a.filter((y) => !targets.some((z) => z.id === y.id)));
      setStatus("Deleted");
    } catch {
      setStatus("Could not delete. Please try again.");
    }
  }
  function openItem(x: Item) {
    if (x.kind === "folder") {
      const child =
        items.find((y) => y.folderId === x.id && y.kind === "project") ||
        items.find((y) => y.folderId === x.id);
      if (child) openItem(child);
    } else if (x.kind === "project") {
      setPid(x.id);
      setActive("");
      setTab("notes");
    } else {
      setPid(x.project || "__loose__");
      setActive(x.id);
      setTab(
        x.kind === "source" ? "sources" : x.kind === "task" ? "tasks" : "notes",
      );
    }
    setQuery("");
  }
  if (collab !== null)
    return (
      <main className="collaboration-main">
        <Collaboration
          language={language}
          key={collab}
          roomId={collab}
          open={openRoom}
          close={closeRoom}
          t={t}
          sources={items.filter((x) => x.kind === "source")}
        />
      </main>
    );
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand tagline={t("A little space for big ideas.")} />
        <WorkspaceTree
          items={items}
          selected={active || pid}
          t={t}
          save={save}
          remove={remove}
          home={() => {
            setPid("");
            setTab("notes");
            setActive("");
          }}
          newProject={() => setModal("project")}
          open={openItem}
        />
        <button className="collab-entry" onClick={() => openRoom("")}>
          ♧ {t("Collaboration")}
        </button>
        <WorkspaceTools
          records={records}
          t={t}
          open={openItem}
          save={save}
          purge={purge}
          setStatus={setStatus}
        />
        <button
          className="side-bottom account-button"
          aria-label={t("Settings")}
          onClick={() => setSettings(true)}
        >
          <span className="avatar">{username[0].toUpperCase()}</span>
          <div title={username}>
            <strong className="account-name">{username}</strong>
            <small>{t("Private \u00b7 Cloud saved")}</small>
          </div>
          <span className="settings-gear">⚙</span>
        </button>
      </aside>
      <main>
        <header>
          <span>
            {t("Workspace")} <b>/</b> {project?.title || t("Projects")}
          </span>
          <span className="save-status">● {t(status)}</span>
        </header>
        <div className="content">
          <div className="eyebrow">{t("COLLECT. CONNECT. CREATE.")}</div>
          <div className="page-heading">
            <div>
              <h1>{project?.title || t("Make room for your next idea.")}</h1>
              <p>
                {project?.description ||
                  t(
                    "Your projects, notes, images and sources. Thoughtfully together.",
                  )}
              </p>
            </div>
            <button className="primary" onClick={() => setModal("project")}>
              ＋ {t("New project")}
            </button>
          </div>
          <div className="summary">
            <div>
              <span>◫</span>
              <strong>{projects.length}</strong>
              <small>{t("Projects in your studio")}</small>
            </div>
            <div>
              <span>▤</span>
              <strong>{items.filter((x) => x.kind === "note").length}</strong>
              <small>{t("Ideas & notes collected")}</small>
            </div>
            <div>
              <span>↗</span>
              <strong>{items.filter((x) => x.kind === "source").length}</strong>
              <small>{t("Sources kept close")}</small>
            </div>
          </div>
          {!project ? (
            <>
              <ProjectDeadlines
                projects={projects}
                t={t}
                open={(id) => {
                  const selected = projects.find((p) => p.id === id);
                  if (selected) openItem(selected);
                }}
              />
              <div className="section-title">
                <h2>{t("Your projects")}</h2>
                <label className="project-color-filter">
                  {t("Color tag")}{" "}
                  <select
                    value={colorFilter}
                    onChange={(e) => setColorFilter(e.target.value)}
                  >
                    <option value="all">{t("All colors")}</option>
                    <option value="">{t("No color")}</option>
                    {Object.keys(projectColors).map((color) => (
                      <option key={color} value={color}>
                        {t(color)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="project-grid">
                {projects
                  .filter(
                    (p) =>
                      colorFilter === "all" ||
                      (p.tagColor || "") === colorFilter,
                  )
                  .map((p) => (
                    <button
                      className="project-card"
                      key={p.id}
                      onClick={() => {
                        setPid(p.id);
                        setActive("");
                      }}
                    >
                      <div className="card-art">
                        ✳ <span>{t("PROJECT SPACE")}</span>
                      </div>
                      <h3>{p.title}</h3>
                      <p>{p.description || t("Ready for your ideas.")}</p>
                      <small>
                        {p.due ? t("Due") + " " + p.due : t("No deadline")}{" "}
                        <span>{t("Open project \u2197")}</span>
                      </small>
                    </button>
                  ))}
                <button
                  className="create-card"
                  onClick={() => setModal("project")}
                >
                  <span>＋</span>
                  <h3>
                    {t(
                      projects.length
                        ? "Create your next project"
                        : "Create your first project",
                    )}
                  </h3>
                  <p>{t("Give your notes and research a home.")}</p>
                </button>
              </div>
              <div className="welcome">
                <span>✧</span>
                <div>
                  <h3>
                    {t("From the first thought to the final submission.")}
                  </h3>
                  <p>
                    {t(
                      "Start a project, collect your research, and tell the story of your process \u2014 one note at a time.",
                    )}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="project-tools">
                {pid !== "__loose__" && (
                  <span>{t(project.projectStatus || "Planned")}</span>
                )}
                <span>
                  {project.due
                    ? t("Due") + " " + project.due
                    : t("No deadline set")}
                </span>
                {pid !== "__loose__" && (
                  <>
                    <button onClick={() => setModal("edit")}>
                      {t("Edit project")}
                    </button>
                    <button onClick={() => remove(project)}>
                      {t("Delete project")}
                    </button>
                  </>
                )}
                <button onClick={() => setPid("")}>
                  {t("All projects \u2197")}
                </button>
              </div>
              <div className="tabs">
                <button
                  className={tab === "notes" ? "on" : ""}
                  onClick={() => setTab("notes")}
                >
                  {t("Notes & images")} <small>{notes.length}</small>
                </button>
                <button
                  className={tab === "sources" ? "on" : ""}
                  onClick={() => setTab("sources")}
                >
                  {t("Sources & references")} <small>{sources.length}</small>
                </button>
                <button
                  className={tab === "tasks" ? "on" : ""}
                  onClick={() => setTab("tasks")}
                >
                  {t("Tasks")} <small>{tasks.length}</small>
                </button>
              </div>
              <div className="work-grid">
                <section>
                  {tab === "notes" && (
                    <>
                      <div className="section-title">
                        <h2>{t("Your thinking, in progress.")}</h2>
                        <button
                          className="primary"
                          onClick={() => {
                            setNoteTemplate("blank");
                            setModal("note");
                          }}
                        >
                          ＋ {t("New note")}
                        </button>
                      </div>
                      <input
                        className="search"
                        placeholder={t("Search titles, text and tags…")}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </>
                  )}
                  {tab === "notes" ? (
                    <>
                      <div className="note-list">
                        {notes
                          .filter((n) =>
                            [n.title, n.body, n.tags]
                              .join(" ")
                              .toLowerCase()
                              .includes(query.toLowerCase()),
                          )
                          .sort(
                            (a, b) => Number(!!b.pinned) - Number(!!a.pinned),
                          )
                          .map((n) => (
                            <button
                              className={
                                "note-tile " + (active === n.id ? "active" : "")
                              }
                              key={n.id}
                              onClick={() => setActive(n.id)}
                            >
                              <span>▤</span>
                              <div>
                                <h3>{n.title}</h3>
                                <p>
                                  {n.body?.slice(0, 90) ||
                                    t("Start writing your ideas\u2026")}
                                </p>
                                <small>
                                  {n.images?.length || 0} {t("images")}
                                </small>
                              </div>
                            </button>
                          ))}
                      </div>
                      {!notes.length && (
                        <div className="empty">
                          ✎<h3>{t("Every project starts with a thought.")}</h3>
                          <p>
                            {t(
                              "Create a note for your ideas, research or process photos.",
                            )}
                          </p>
                        </div>
                      )}
                      {note && (
                        <NoteEditor
                          key={note.id}
                          note={note}
                          t={t}
                          save={save}
                          remove={remove}
                          setStatus={setStatus}
                          sources={sources}
                        />
                      )}
                    </>
                  ) : tab === "tasks" ? (
                    <TaskBoard
                      tasks={tasks}
                      project={pid === "__loose__" ? "" : pid}
                      t={t}
                      save={save}
                      remove={remove}
                    />
                  ) : (
                    <SourceManager
                      sources={sources}
                      project={pid === "__loose__" ? "" : pid}
                      t={t}
                      save={save}
                      remove={remove}
                      setStatus={setStatus}
                    />
                  )}
                </section>
                <aside className="right-rail">
                  <div className="rail-card">
                    <div className="eyebrow">{t("A GENTLE REMINDER")}</div>
                    <h3>
                      {t("Capture the process,")}
                      <br />
                      {t("not just the outcome.")}
                    </h3>
                    <p>
                      {t(
                        "Save your sketches, screenshots and small discoveries while they\u2019re fresh.",
                      )}
                    </p>
                    <span className="flower">✳</span>
                  </div>
                  <div className="rail-links">
                    <h3>{t("Project at a glance")}</h3>
                    <p>
                      ▤ &nbsp; {notes.length} {t("notes")}
                    </p>
                    <p>
                      ▧ &nbsp;{" "}
                      {notes.reduce((a, n) => a + (n.images?.length || 0), 0)}{" "}
                      {t("images")}
                    </p>
                    <p>
                      ↗ &nbsp; {sources.length} {t("sources")}
                    </p>
                  </div>
                  <small className="hint">
                    {t(
                      "Citation templates support common sources. Check missing fields and formatting before submission.",
                    )}
                  </small>
                </aside>
              </div>
            </>
          )}
          <footer>
            {t("MADE FOR YOUR LEARNING JOURNEY")} <span>Research</span>
          </footer>
        </div>
      </main>
      {settings && (
        <ModalOverlay onClick={() => setSettings(false)}>
          <section
            className="modal settings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              className="close"
              aria-label={t("Close settings")}
              onClick={() => setSettings(false)}
            >
              ×
            </button>
            <div className="eyebrow">RESEARCH</div>
            <h2 id="settings-title">{t("Settings")}</h2>
            <div className="profile-row">
              <strong>@{username}</strong>
              <a href={clientPath("/login?mode=password")}>Change password</a>
              <form method="post" action="/account/sign-out" onSubmit={(e) => { if(isPages()) { e.preventDefault(); void pageAccount("sign-out").catch(() => alert("Could not sign out. Please try again.")); } }}>
                <button type="submit">{t("Sign out")}</button>
              </form>
            </div>
          </section>
        </ModalOverlay>
      )}
      {modal && (
        <ModalOverlay>
          <form
            className="modal"
            key={modal + active}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const values = Object.fromEntries(f.entries());
              let x: Item;
              if (modal === "project" || modal === "edit") {
                x = {
                  ...(modal === "edit" ? project : {}),
                  id: modal === "edit" ? pid : crypto.randomUUID(),
                  kind: "project",
                  ...values,
                };
              } else if (modal === "note") {
                x = {
                  id: crypto.randomUUID(),
                  kind: "note",
                  project: pid === "__loose__" ? "" : pid,
                  ...noteTemplateContent(noteTemplate, language),
                  template: noteTemplate,
                  images: [],
                  ...values,
                };
              } else {
                x = {
                  ...(modal === "source-edit"
                    ? items.find((x) => x.id === active)
                    : {}),
                  id: modal === "source-edit" ? active : crypto.randomUUID(),
                  kind: "source",
                  project: pid === "__loose__" ? "" : pid,
                  ...values,
                };
                if (x.url && !/^https?:\/\//i.test(x.url)) {
                  setStatus(t("Please use an https:// or http:// link"));
                  return;
                }
              }
              if (await save(x)) {
                if (x.kind === "project") setPid(x.id);
                if (x.kind === "note") setActive(x.id);
                setModal("");
              }
            }}
          >
            <button
              type="button"
              className="close"
              onClick={() => setModal("")}
            >
              ×
            </button>
            <div className="eyebrow">{t("YOUR STUDIO")}</div>
            <h2>
              {modal === "project"
                ? t("A fresh beginning.")
                : modal === "edit"
                  ? t("Edit project")
                  : modal === "note"
                    ? t("Make a little space for an idea.")
                    : t("Keep a useful source.")}
            </h2>
            <label>
              {t("Title")}
              <input
                name="title"
                required
                maxLength={180}
                defaultValue={
                  modal === "edit"
                    ? project?.title
                    : modal === "source-edit"
                      ? items.find((x) => x.id === active)?.title
                      : ""
                }
              />
            </label>
            {(modal === "project" || modal === "edit") && (
              <>
                <label>
                  {t("Description")}
                  <textarea
                    name="description"
                    defaultValue={modal === "edit" ? project?.description : ""}
                  />
                </label>
                <label>
                  {t("Due date")}
                  <input
                    name="due"
                    type="date"
                    defaultValue={modal === "edit" ? project?.due : ""}
                  />
                </label>
                <label>
                  {t("Project status")}
                  <select
                    name="projectStatus"
                    defaultValue={
                      modal === "edit"
                        ? project?.projectStatus || "Planned"
                        : "Planned"
                    }
                  >
                    {["Planned", "In progress", "Completed"].map((status) => (
                      <option key={status} value={status}>
                        {t(status)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Color tag")}
                  <select
                    name="tagColor"
                    defaultValue={
                      modal === "edit" ? project?.tagColor || "" : ""
                    }
                  >
                    <option value="">{t("No color")}</option>
                    {Object.keys(projectColors).map((color) => (
                      <option key={color} value={color}>
                        {t(color)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {modal === "note" && (
              <NoteTemplatePicker
                id="personal-note-template"
                value={noteTemplate}
                onChange={setNoteTemplate}
                language={language}
                t={t}
              />
            )}
            {modal.startsWith("source") && (
              <>
                {["url", "author", "year", "publisher", "summary"].map(
                  (key) => (
                    <label key={key}>
                      {key === "url"
                        ? t("Source URL")
                        : key === "summary"
                          ? t("Your notes")
                          : t(key.charAt(0).toUpperCase() + key.slice(1))}
                      <input
                        name={key}
                        type={key === "url" ? "url" : "text"}
                        required={key === "url"}
                        defaultValue={
                          modal === "source-edit"
                            ? items.find((x) => x.id === active)?.[key]
                            : ""
                        }
                      />
                    </label>
                  ),
                )}
              </>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? t("Saving\u2026")
                : t(
                    modal === "project" || modal === "edit"
                      ? "Save project"
                      : modal === "note"
                        ? "Save note"
                        : "Save source",
                  )}
            </button>
          </form>
        </ModalOverlay>
      )}
    </div>
  );
}
