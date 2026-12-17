export type Draft = { text: string; base: number; conflict?: boolean };
export function recoverDrafts(
  raw: string | null,
  blocks: { id: string; text: string; rev: number }[],
): Record<string, Draft> {
  if (!raw) return {};
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== "object") return {};
  const result: Record<string, Draft> = {};
  for (const b of blocks) {
    const d = data[b.id] as Partial<Draft> | undefined;
    if (
      !d ||
      typeof d.text !== "string" ||
      d.text.length > 8000 ||
      !Number.isSafeInteger(d.base) ||
      d.text === b.text
    )
      continue;
    result[b.id] = {
      text: d.text,
      base: d.base!,
      conflict: !!d.conflict || d.base !== b.rev,
    };
  }
  return result;
}
