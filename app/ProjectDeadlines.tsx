export const projectColors = {
  red: "#ba444b",
  orange: "#bf641c",
  yellow: "#a47806",
  green: "#378060",
  blue: "#4074bb",
  purple: "#845db0",
};
type Project = {
  id: string;
  title?: string;
  due?: string;
  projectStatus?: string;
};
type Translate = (text: string) => string;

function calendarDate(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}

export default function ProjectDeadlines({
  projects,
  open,
  t,
}: {
  projects: Project[];
  open: (id: string) => void;
  t: Translate;
}) {
  const today = calendarDate(0);
  const horizon = calendarDate(7);
  const reminders = projects
    .filter((p) => p.due && p.due <= horizon && p.projectStatus !== "Completed")
    .sort((a, b) => a.due!.localeCompare(b.due!));
  return (
    <section className="deadline-panel" aria-labelledby="deadline-title">
      <h2 id="deadline-title">{t("Deadline reminders")}</h2>
      {reminders.length ? (
        <ul>
          {reminders.map((p) => {
            const status =
              p.due! < today
                ? "Overdue"
                : p.due === today
                  ? "Due today"
                  : "Due within 7 days";
            return (
              <li key={p.id}>
                <button type="button" onClick={() => open(p.id)}>
                  <span>{p.title}</span>
                  <span
                    className={status === "Overdue" ? "deadline-overdue" : ""}
                  >
                    {t(status)} <time dateTime={p.due}>{p.due}</time>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{t("No overdue projects or deadlines in the next 7 days.")}</p>
      )}
    </section>
  );
}
