"use client";
import { workspaceFetch, clientPath, mediaPath } from "./session";
import { useEffect, useState } from "react";
import { download, type Item } from "./workspace-utils";
import {
  ArrowLeft,
  ArrowUpRight,
  FileText,
  FolderOpen,
  Link2,
  Plus,
  Search,
  Users,
  Paperclip,
  Settings2,
  Trash2,
  Cloud,
  Upload,
  ChevronDown,
} from "lucide-react";
import GroupChat, { type Message } from "./GroupChat";
import NoteEditor from "./NoteEditor";
import NoteTemplatePicker from "./NoteTemplatePicker";
import type { Language } from "./translations";
import { recoverDrafts } from "./collaboration-drafts";

type Block = { id: string; text: string; rev: number };
type Room = {
  linkEnabled: boolean;
  shareToken?: string;
  chat?: Message[];
  docRev: number;
  document?: Partial<Item>;
  versions?: Partial<Item>[];
  deleted: boolean;
  files: { id: string; name: string; size: number; canRemove: boolean }[];
  id: string;
  viewer: string;
  title: string;
  rev: number;
  blocks: Block[];
  isOwner: boolean;
  members: string[];
};
type Translate = (key: string) => string;
const endpoint = "/api/collaboration";

export default function Collaboration({
  language,
  roomId,
  open,
  close,
  t,
  sources = [],
}: {
  language: Language;
  sources?: Item[];
  roomId: string;
  open: (id: string) => void;
  close: () => void;
  t: Translate;
}) {
  const [room, setRoom] = useState<Room | null>(null),
    [list, setList] = useState<
      { id: string; title: string; deleted?: boolean }[]
    >([]);
  const [shareFallback, setShareFallback] = useState(""),
    [linkFull, setLinkFull] = useState(false);
  const [template, setTemplate] = useState("blank");
  const [title, setTitle] = useState(""),
    [username, setUsername] = useState("");
  const [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    [missing, setMissing] = useState(false);
  const [authNeeded, setAuthNeeded] = useState(false),
    [newTitle, setNewTitle] = useState("");
  const [query, setQuery] = useState(""),
    [loaded, setLoaded] = useState(false);
  const [dirty, setDirty] = useState(false),
    [legacy, setLegacy] = useState<string[]>([]);
  useEffect(() => {
    if (!room?.viewer) return;
    try {
      const raw = localStorage.getItem(
        "study-studio:room-draft:" + room.viewer + ":" + room.id,
      );
      const recovered = recoverDrafts(raw, room.blocks);
      setLegacy(Object.values(recovered).map((d) => d.text));
    } catch {}
  }, [room?.id, room?.viewer]);
  function adopt(next: Room) {
    setRoom((previous) =>
      previous?.id === next.id && previous.rev > next.rev ? previous : next,
    );
  }
  useEffect(() => {
    let stopped = false;
    let joining = false;
    async function refresh() {
      if (joining) return;
      try {
        let r = await workspaceFetch(
          endpoint + (roomId ? "?room=" + encodeURIComponent(roomId) : ""),
          { cache: "no-store" },
        );
        if (stopped) return;
        const token =
          roomId && new URLSearchParams(location.search).get("invite");
        if (r.status === 404 && token) {
          joining = true;
          try {
            r = await workspaceFetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ room: roomId, action: "joinLink", token }),
            });
          } finally {
            joining = false;
          }
          if (stopped) return;
          if (r.status === 409) {
            setLoaded(true);
            setLinkFull(true);
            setMissing(true);
            return;
          }
        }
        if (r.status === 404 || r.status === 401 || r.status === 403) {
          setLoaded(true);
          setAuthNeeded(r.status === 401);
          setMissing(true);
          return;
        }
        if (!r.ok) throw Error();
        const data = await r.json();
        if (stopped) return;
        if (token) {
          const url = new URL(location.href);
          url.searchParams.delete("invite");
          history.replaceState(null, "", url);
        }
        setMissing(false);
        setAuthNeeded(false);
        setLinkFull(false);
        if (roomId) adopt(data as Room);
        else setList(data as typeof list);
        setError(false);
        setLoaded(true);
      } catch {
        if (!stopped) setError(true);
      }
    }
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [roomId]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function mutate(payload: Record<string, unknown>) {
    const r = await workspaceFetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room: roomId, ...payload }),
    });
    const data = (await r.json()) as Room & { room?: Room };
    if (r.ok && payload.action !== "purge") adopt(data);
    else if (r.status === 409 && data.room) adopt(data.room);
    return { ok: r.ok, status: r.status, data };
  }
  async function action(payload: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const result = await mutate(payload);
      if (!result.ok) throw Error();
      if (payload.action === "create") open(result.data.id);
      if (payload.action === "invite") setUsername("");
      if (payload.action === "rename") setNewTitle("");
      if (payload.action === "trash") open("");
    } catch {
      setMessage("Action failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function upload(file: File) {
    if (busy) return;
    if (file.size > 8 * 1024 * 1024 || !file.size) {
      setMessage("Choose a file between 1 byte and 8 MB.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const body = new FormData();
      body.append("file", file);
      const r = await workspaceFetch(
        endpoint + "/files?room=" + encodeURIComponent(roomId),
        { method: "POST", body },
      );
      if (!r.ok) throw Error();
      setMessage("Attachment added");
    } catch {
      setMessage("Could not upload attachment.");
    } finally {
      setBusy(false);
    }
  }
  function leave() {
    if (!dirty || confirm(t("Leave with unsaved drafts?"))) close();
  }
  async function saveNote(note: Item) {
    setMessage("Saving…");
    try {
      const result = await mutate({
        action: "saveDocument",
        base: note.revision,
        document: {
          title: note.title,
          html: note.html || "",
          body: note.body || "",
          tags: note.tags || "",
          citationStyle: note.citationStyle,
          comments: note.comments || [],
        },
      });
      if (result.ok) {
        setMessage("All changes saved");
        return true;
      }
      if (result.status === 409) {
        setMessage(
          "A teammate saved a newer version. Your draft is still here.",
        );
        return false;
      }
      throw Error();
    } catch {
      setMessage("Could not sync. Your draft is still here.");
      return false;
    }
  }
  async function copy() {
    if (!room || busy) return;
    setMessage("");
    setShareFallback("");
    setBusy(true);
    try {
      let token = room.shareToken;
      if (room.isOwner && !token) {
        const result = await mutate({ action: "enableLink" });
        if (!result.ok || !result.data.shareToken) throw Error();
        token = result.data.shareToken;
      }
      const link = new URL(clientPath("/"), location.origin);
      link.searchParams.set("room", roomId);
      if (token) link.searchParams.set("invite", token);
      try {
        await navigator.clipboard.writeText(link.href);
        setMessage("Room link copied");
      } catch {
        setShareFallback(link.href);
      }
    } catch {
      setMessage("Action failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const backLabel = t(roomId ? "Back to shared notes" : "Back to workspace");
  const activeNotes = list.filter((x) => !x.deleted);
  const matches = activeNotes.filter((x) =>
    x.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <div className="collaboration collaboration-v3">
      <header className="collab-topbar">
        <div className="collab-crumb">
          <button
            type="button"
            onClick={leave}
            aria-label={backLabel}
            title={backLabel}
          >
            <ArrowLeft size={17} />
          </button>
          <span className="collab-brand">Research</span>
          <span className="collab-slash">/</span>
          <span className="collab-section-label">{t("Collaboration")}</span>
          {roomId && room && (
            <>
              <span className="collab-slash">/</span>
              <strong title={room.title}>{room.title}</strong>
            </>
          )}
        </div>
        {roomId && room && !room.deleted && !missing && (
          <div className="collab-top-actions">
            <span className={"collab-sync" + (error ? " sync-offline" : "")}>
              <Cloud size={15} />
              {t(
                error
                  ? "Offline"
                  : dirty
                    ? "Unsynced changes"
                    : "All changes saved",
              )}
            </span>
            <button
              className="primary collab-share"
              disabled={busy}
              onClick={copy}
            >
              <Link2 size={15} />
              {t(room.isOwner ? "Copy invite link" : "Copy room link")}
            </button>
          </div>
        )}
      </header>
      <div className="collab-content">
        {shareFallback && (
          <label className="collab-notice">
            {t("Copy this link")}{" "}
            <input
              value={shareFallback}
              readOnly
              onFocus={(e) => e.currentTarget.select()}
            />
          </label>
        )}
        {message && (
          <p className="collab-notice" role="status">
            {t(message)}
          </p>
        )}
        {error && (
          <p className="collab-notice" role="status">
            {t("Connection interrupted. Reconnecting…")}
          </p>
        )}
        {missing &&
          (authNeeded ? (
            <p>
              <a
                className="collab-link"
                href={
                  clientPath("/login?return_to=" +
                  encodeURIComponent(
                    roomId ? "/" + location.search : "/?collaboration=1",
                  ))
                }
                target="_top"
              >
                {t("Sign in to collaborate")}
              </a>
            </p>
          ) : (
            <p role="alert">
              {t(
                linkFull
                  ? "This note has reached its member limit."
                  : "This note is unavailable or you have not been invited.",
              )}
            </p>
          ))}
        {!roomId && !missing && (
          <>
            <section className="collab-hero">
              <div className="collab-hero-copy">
                <span className="collab-kicker">
                  <Users size={15} /> {t("Team workspace")}
                </span>
                <h1>{t("Collaboration")}</h1>
                <p>
                  {t("Create a shared note and edit it with your teammates.")}
                </p>
              </div>
              <div className="collab-hero-art" aria-hidden="true">
                <span />
                <span />
                <span />
                <FileText size={32} strokeWidth={1.2} />
              </div>
            </section>
            <div className="collab-library">
              <section className="collab-doc-list">
                <div className="collab-list-head">
                  <div>
                    <h2>{t("Shared notes")}</h2>
                    <span>
                      {activeNotes.length} {t("Documents")}
                    </span>
                  </div>
                  <label className="collab-search">
                    <Search size={15} />
                    <input
                      aria-label={t("Search shared notes")}
                      placeholder={t("Search shared notes")}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                </div>
                <div className="collab-doc-grid">
                  {matches.map((x) => (
                    <button
                      className="collab-doc-card"
                      key={x.id}
                      onClick={() => open(x.id)}
                    >
                      <span className="collab-doc-icon">
                        <FileText size={21} />
                      </span>
                      <ArrowUpRight size={17} className="collab-card-arrow" />
                      <strong>{x.title}</strong>
                      <small>{t("Shared note")}</small>
                    </button>
                  ))}
                </div>
                {!matches.length && (
                  <div className="collab-empty">
                    <FolderOpen size={27} />
                    <p>
                      {t(
                        !loaded
                          ? "Loading workspace…"
                          : query
                            ? "No matching notes"
                            : "No shared notes yet",
                      )}
                    </p>
                  </div>
                )}
              </section>
              <section className="collab-create">
                <span className="collab-doc-icon">
                  <Plus size={19} />
                </span>
                <h2>{t("Create shared note")}</h2>
                <form
                  className="collab-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void action({
                      action: "create",
                      title,
                      template,
                      language,
                    });
                  }}
                >
                  <label htmlFor="shared-new-title">{t("Title")}</label>
                  <input
                    id="shared-new-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t("Title")}
                    maxLength={120}
                    required
                  />
                  <NoteTemplatePicker
                    id="shared-note-template"
                    value={template}
                    onChange={setTemplate}
                    language={language}
                    t={t}
                  />
                  <button className="primary" disabled={busy}>
                    <Plus size={15} />
                    {t("Create shared note")}
                  </button>
                </form>
              </section>
            </div>
            {list.some((x) => x.deleted) && (
              <details className="collab-trash">
                <summary>
                  <Trash2 size={15} />
                  {t("Collaboration trash")}
                  <ChevronDown size={15} />
                </summary>
                <div className="collab-list">
                  {list
                    .filter((x) => x.deleted)
                    .map((x) => (
                      <div className="trash-item-with-close" key={x.id}>
                        <button
                          className="trash-item-name"
                          onClick={() => open(x.id)}
                        >
                          {x.title}
                        </button>
                        <button
                          type="button"
                          className="trash-permanent-x"
                          disabled={busy}
                          title={t("Delete permanently")}
                          aria-label={t("Delete permanently") + ": " + x.title}
                          onClick={async () => {
                            if (
                              !confirm(
                                t(
                                  "Permanently delete this item and its contents? This cannot be undone.",
                                ) +
                                  "\n\n" +
                                  x.title,
                              )
                            )
                              return;
                            setBusy(true);
                            setMessage("");
                            try {
                              const result = await mutate({
                                action: "purge",
                                room: x.id,
                              });
                              if (!result.ok) throw Error();
                              setList((prev) =>
                                prev.filter((item) => item.id !== x.id),
                              );
                            } catch {
                              setMessage("Action failed. Please try again.");
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                </div>
              </details>
            )}
          </>
        )}
        {roomId && room?.deleted && !missing && (
          <p>
            {t("This note is in the trash.")}{" "}
            <button
              className="primary"
              disabled={busy}
              onClick={() => action({ action: "restore" })}
            >
              {t("Restore")}
            </button>
          </p>
        )}
        {roomId && room && !room.deleted && !missing && (
          <>
            <div className="collab-document-heading">
              <span className="collab-doc-icon">
                <FileText size={23} />
              </span>
              <div>
                <span className="collab-kicker">{t("Shared note")}</span>
                <h1>{room.title}</h1>
                <p>
                  {t(
                    "Saved changes appear for teammates within a few seconds.",
                  )}
                </p>
              </div>
            </div>
            <div className="collab-document-grid">
              <div className="collab-paper">
                {legacy.length > 0 && (
                  <button
                    className="collab-link"
                    onClick={() =>
                      download(
                        room.title + "-previous-draft.txt",
                        legacy.join("\n\n"),
                      )
                    }
                  >
                    {t("Download earlier unsaved draft")}
                  </button>
                )}
                <NoteEditor
                  note={{
                    ...room.document,
                    id: room.id,
                    kind: "note",
                    title: room.title,
                    body:
                      room.document?.body ??
                      room.blocks.map((b) => b.text).join("\n\n"),
                    versions: room.versions,
                    revision: room.docRev,
                  }}
                  t={t}
                  save={saveNote}
                  setStatus={setMessage}
                  sources={sources}
                  remove={async () => {
                    if (
                      !dirty &&
                      confirm(t("Move this shared note to the trash?"))
                    )
                      await action({ action: "trash" });
                  }}
                  shared={{
                    draftKey:
                      "study-studio:shared-document:" +
                      room.viewer +
                      ":" +
                      room.id,
                    uploadUrl:
                      endpoint + "/files?room=" + encodeURIComponent(roomId),
                    canDelete: room.isOwner,
                    onDirty: setDirty,
                  }}
                />
              </div>
              <aside
                className="collab-rail"
                aria-label={t("Shared note details")}
              >
                <GroupChat
                  messages={room.chat || []}
                  t={t}
                  send={async (text, messageId) =>
                    (await mutate({ action: "chat", text, messageId })).ok
                  }
                />
                {room.isOwner && (
                  <details className="collab-members">
                    <summary>
                      <Settings2 size={17} />
                      {t("Manage shared note")}
                      <ChevronDown size={15} />
                    </summary>
                    <form
                      className="collab-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void action({ action: "rename", title: newTitle });
                      }}
                    >
                      <input
                        aria-label={t("New title")}
                        value={newTitle}
                        placeholder={room.title}
                        onChange={(e) => setNewTitle(e.target.value)}
                        required
                        maxLength={120}
                      />
                      <button className="primary" disabled={busy}>
                        {t("Rename")}
                      </button>
                    </form>
                    <button
                      disabled={busy || dirty}
                      onClick={() => {
                        if (confirm(t("Move this shared note to the trash?")))
                          void action({ action: "trash" });
                      }}
                    >
                      {t("Move to trash")}
                    </button>
                  </details>
                )}
                <section className="collab-members">
                  <h2>
                    <Paperclip size={17} />
                    {t("Shared attachments")}
                    <span className="collab-count">
                      {room.files?.length || 0}
                    </span>
                  </h2>
                  <label className="collab-upload">
                    <Upload size={15} />
                    <span>{t("Add attachment (up to 8 MB)")}</span>
                    <input
                      type="file"
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void upload(file);
                      }}
                    />
                  </label>
                  {(room.files || []).map((f) => (
                    <div className="collab-member" key={f.id}>
                      <a
                        className="collab-link"
                        href={mediaPath(
                          endpoint +
                          "/files?room=" +
                          encodeURIComponent(roomId) +
                          "&file=" +
                          encodeURIComponent(f.id)
                        )}
                        download
                      >
                        {f.name} ↓
                      </a>
                      {f.canRemove && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (confirm(t("Remove this shared attachment?")))
                              void action({ action: "removeFile", file: f.id });
                          }}
                        >
                          {t("Remove attachment")}
                        </button>
                      )}
                    </div>
                  ))}
                </section>
                {room.isOwner && (
                  <details className="collab-members">
                    <summary>
                      <Users size={17} />
                      {t("Manage members")}
                      <ChevronDown size={15} />
                    </summary>
                    <p>
                      {t(
                        "Anyone with the invite link can sign in and join this note as an editor.",
                      )}
                    </p>
                    {room.linkEnabled && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          setShareFallback("");
                          void action({ action: "disableLink" });
                        }}
                      >
                        {t("Disable invite link")}
                      </button>
                    )}
                    {room.linkEnabled && (
                      <p>{t("Disabling the link keeps existing members.")}</p>
                    )}
                    <p>
                      {t(
                        "Enter their Research username, then share the room link.",
                      )}
                    </p>
                    <form
                      className="collab-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void action({ action: "invite", username });
                      }}
                    >
                      <input
                        aria-label={t("Username")}
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                      />
                      <button className="primary" disabled={busy}>
                        {t("Add member")}
                      </button>
                    </form>
                    {room.members.map((member) => (
                      <div key={member} className="collab-member">
                        <span>{member}</span>
                        <button
                          disabled={busy}
                          onClick={() =>
                            action({ action: "revoke", username: member })
                          }
                        >
                          {t("Revoke access")}
                        </button>
                      </div>
                    ))}
                  </details>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
