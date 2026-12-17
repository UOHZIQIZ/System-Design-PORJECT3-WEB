"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";

export type Message = {
  id: string;
  author: string;
  text: string;
  sentAt: string;
  mine: boolean;
};
export default function GroupChat({
  messages,
  t,
  send,
}: {
  messages: Message[];
  t: (s: string) => string;
  send: (text: string, id: string) => Promise<boolean>;
}) {
  const [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const pending = useRef<{ id: string; text: string } | null>(null);
  const log = useRef<HTMLDivElement>(null),
    follow = useRef(true);
  const last = messages.at(-1)?.id;
  useEffect(() => {
    if (follow.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [last]);
  async function submit() {
    const body = text.trim();
    if (!body || busy) return;
    const id =
      pending.current?.text === body ? pending.current.id : crypto.randomUUID();
    pending.current = { id, text: body };
    setBusy(true);
    setFailed(false);
    try {
      follow.current = true;
      if (!(await send(body, id))) throw Error();
      setText("");
      pending.current = null;
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="collab-members group-chat" aria-label={t("Group chat")}>
      <h2>
        <MessageCircle size={17} />
        {t("Group chat")}
      </h2>
      <div
        className="group-chat-log"
        role="log"
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 36;
        }}
      >
        {!messages.length && (
          <p className="group-chat-empty">
            {t("Start a conversation with your group.")}
          </p>
        )}
        {messages.map((m) => (
          <article className={m.mine ? "mine" : ""} key={m.id}>
            <div>
              <strong>{m.mine ? t("You") : m.author}</strong>
              <time dateTime={m.sentAt}>
                {new Date(m.sentAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </time>
            </div>
            <p>{m.text}</p>
          </article>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <textarea
          aria-label={t("Write a message")}
          placeholder={t("Write a message")}
          value={text}
          maxLength={1000}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          className="primary"
          type="submit"
          disabled={busy || !text.trim()}
        >
          <Send size={14} />
          {t(busy ? "Sending…" : "Send")}
        </button>
      </form>
      {failed && <p role="alert">{t("Message not sent. Try again.")}</p>}
      {messages.length >= 100 && (
        <small>{t("Showing the latest 100 messages.")}</small>
      )}
    </section>
  );
}
