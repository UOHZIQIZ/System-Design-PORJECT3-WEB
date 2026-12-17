import { escapeHTML } from "./workspace-utils";

type Local = readonly [string];
type Template = { id: string; name: Local; sections: Local[] };
export const noteTemplates: Template[] = [
  {
    id: "blank",
    name: ["Blank note"],
    sections: [],
  },
  {
    id: "lecture",
    name: ["Lecture notes"],
    sections: [
      ["Topic & date"],
      ["Key concepts"],
      ["Examples"],
      ["Questions to review"],
    ],
  },
  {
    id: "reading",
    name: ["Reading notes"],
    sections: [
      ["Source & pages"],
      ["Main argument"],
      ["Quotes & page numbers"],
      ["My response"],
    ],
  },
  {
    id: "assignment",
    name: ["Assignment plan"],
    sections: [
      ["Brief & deadline"],
      ["Deliverables & criteria"],
      ["Tasks & milestones"],
      ["Before submission"],
    ],
  },
  {
    id: "meeting",
    name: ["Group meeting"],
    sections: [
      ["Date & attendees"],
      ["Agenda"],
      ["Decisions"],
      ["Next steps, owners & due dates"],
    ],
  },
  {
    id: "research",
    name: ["Research notes"],
    sections: [
      ["Research question"],
      ["Key findings"],
      ["Sources"],
    ],
  },
  {
    id: "process",
    name: ["Process journal"],
    sections: [
      ["What I did"],
      ["What I learned"],
      ["Next steps"],
    ],
  },
];
export function templateText(value: Local, _language: unknown) {
  return value[0];
}
export function getTemplate(id: unknown) {
  return (
    noteTemplates.find((template) => template.id === id) ?? noteTemplates[0]
  );
}
export function noteTemplateContent(id: unknown, language: unknown) {
  const headings = getTemplate(id).sections.map((section) =>
    templateText(section, language),
  );
  return {
    body: headings.join("\n\n"),
    html: headings
      .map((heading) => "<h2>" + escapeHTML(heading) + "</h2><p><br></p>")
      .join(""),
  };
}
