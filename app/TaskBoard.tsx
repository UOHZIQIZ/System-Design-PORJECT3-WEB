"use client";
import ModalOverlay from "./ModalOverlay";
import { useState } from "react";
import { type Item } from "./workspace-utils";
export default function TaskBoard({
  tasks,
  project,
  t,
  save,
  remove,
}: {
  tasks: Item[];
  project: string;
  t: (s: string) => string;
  save: (x: Item) => Promise<boolean | undefined>;
  remove: (x: Item) => Promise<void>;
}) {
  const [view, setView] = useState("board"),
    [edit, setEdit] = useState<Item | null>(null),
    [busy, setBusy] = useState(false);
  const columns = ["To do", "In progress", "Done"];
  const sorted = [...tasks].sort((a, b) =>
    (a.due || "9999").localeCompare(b.due || "9999"),
  );
  function card(task: Item) {
    return (
      <div
        className={"task-card priority-" + task.priority}
        key={task.id}
        draggable
        onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
      >
        <span className="task-priority">{t(task.priority || "Normal")}</span>
        <h3>{task.title}</h3>
        <p>{task.description}</p>
        {task.due && (
          <time
            className={
              task.due < new Date().toLocaleDateString("en-CA") &&
              task.status !== "Done"
                ? "overdue"
                : ""
            }
          >
            {task.due}
          </time>
        )}
        <select
          aria-label={t("Task status") + " " + task.title}
          value={task.status || "To do"}
          onChange={(e) => save({ ...task, status: e.target.value })}
        >
          {columns.map((c) => (
            <option key={c} value={c}>
              {t(c)}
            </option>
          ))}
        </select>
        <div>
          <button onClick={() => setEdit(task)}>{t("Edit")}</button>
          <button onClick={() => remove(task)}>{t("Delete")}</button>
        </div>
      </div>
    );
  }
  return (
    <section className="task-workspace">
      <div className="section-title">
        <div>
          <h2>{t("Plan your next step.")}</h2>
          <p>
            {tasks.filter((x) => x.status === "Done").length} / {tasks.length}{" "}
            {t("completed")}
          </p>
        </div>
        <button
          className="primary"
          onClick={() =>
            setEdit({
              id: crypto.randomUUID(),
              kind: "task",
              project,
              title: "",
              status: "To do",
              priority: "Normal",
            })
          }
        >
          ＋ {t("New task")}
        </button>
      </div>
      <div className="view-controls">
        {["board", "list", "calendar"].map((v) => (
          <button
            className={view === v ? "on" : ""}
            key={v}
            onClick={() => setView(v)}
          >
            {t(v === "board" ? "Board" : v === "list" ? "List" : "Due dates")}
          </button>
        ))}
      </div>
      {view === "board" ? (
        <div className="kanban">
          {columns.map((c) => (
            <div
              className="kanban-column"
              key={c}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const task = tasks.find(
                  (x) => x.id === e.dataTransfer.getData("text/plain"),
                );
                if (task) save({ ...task, status: c });
              }}
            >
              <h3>
                {t(c)}{" "}
                <small>
                  {tasks.filter((x) => (x.status || "To do") === c).length}
                </small>
              </h3>
              {tasks.filter((x) => (x.status || "To do") === c).map(card)}
            </div>
          ))}
        </div>
      ) : (
        <div className="task-list">
          {sorted.filter((x) => view !== "calendar" || x.due).map(card)}
          {view === "calendar" && !tasks.some((x) => x.due) && (
            <p>{t("Add a due date to see tasks here.")}</p>
          )}
        </div>
      )}
      {!tasks.length && (
        <p className="empty-small">
          {t("Break your project into small, manageable tasks.")}
        </p>
      )}
      {edit && (
        <ModalOverlay>
          <form
            className="modal"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              if (
                await save({
                  ...edit,
                  ...Object.fromEntries(
                    new FormData(e.currentTarget).entries(),
                  ),
                })
              )
                setEdit(null);
              setBusy(false);
            }}
          >
            <button
              className="close"
              type="button"
              onClick={() => setEdit(null)}
            >
              ×
            </button>
            <h2>{t("Task")}</h2>
            <label>
              {t("Title")}
              <input name="title" required defaultValue={edit.title} />
            </label>
            <label>
              {t("Description")}
              <textarea
                name="description"
                defaultValue={edit.description || ""}
              />
            </label>
            <label>
              {t("Due date")}
              <input name="due" type="date" defaultValue={edit.due || ""} />
            </label>
            <label>
              {t("Priority")}
              <select name="priority" defaultValue={edit.priority || "Normal"}>
                {["Low", "Normal", "High"].map((x) => (
                  <option key={x} value={x}>
                    {t(x)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Task status")}
              <select name="status" defaultValue={edit.status || "To do"}>
                {columns.map((x) => (
                  <option key={x} value={x}>
                    {t(x)}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary" disabled={busy}>
              {t(busy ? "Saving…" : "Save")}
            </button>
          </form>
        </ModalOverlay>
      )}
    </section>
  );
}
