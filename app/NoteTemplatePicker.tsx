"use client";
import type { Language } from "./translations";
import { getTemplate, noteTemplates, templateText } from "./note-templates";

export default function NoteTemplatePicker({
  id,
  value,
  onChange,
  language,
  t,
}: {
  id: string;
  value: string;
  onChange: (id: string) => void;
  language: Language;
  t: (key: string) => string;
}) {
  const { sections } = getTemplate(value);
  return (
    <div className="note-template-picker">
      <label htmlFor={id}>{t("Template")}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={sections.length ? id + "-preview" : undefined}
      >
        {noteTemplates.map((template) => (
          <option key={template.id} value={template.id}>
            {templateText(template.name, language)}
          </option>
        ))}
      </select>
      {sections.length > 0 && (
        <div className="note-template-preview" id={id + "-preview"}>
          <small>{t("Included sections")}</small>
          <ul>
            {sections.map((section) => (
              <li key={section[0]}>{templateText(section, language)}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
