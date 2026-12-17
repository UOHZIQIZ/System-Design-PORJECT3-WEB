import { requestAccount, sameOrigin } from "../../../lib/accounts";
import { collection } from "../../../lib/storage";

const kinds = ["project", "note", "source", "folder", "task"];
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

export async function GET(request: Request) {
  const user = await requestAccount(request);
  if (!user) return reply({ error: "Sign in required" }, 401);
  const records = await collection("records");
  const rows = await records
    .find({ owner: user.id, kind: { $in: kinds } })
    .toArray();
  return reply(
    rows.map((row) => ({ ...row.data, id: row._id, kind: row.kind })),
  );
}

export async function POST(request: Request) {
  const user = await requestAccount(request);
  if (!user) return reply({ error: "Sign in required" }, 401);
  if (!sameOrigin(request)) return reply({ error: "Forbidden" }, 403);
  const raw = await request.text();
  if (raw.length > 4_000_000)
    return reply({ error: "Record is too large" }, 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Invalid record" }, 400);
  }
  if (
    !body ||
    typeof body.id !== "string" ||
    !body.id ||
    !kinds.includes(body.kind)
  )
    return reply({ error: "Invalid record" }, 400);
  const { id, kind, ...data } = body;
  const records = await collection("records");
  try {
    await records.updateOne(
      { _id: id, owner: user.id, kind },
      { $set: { data, updatedAt: new Date() } },
      { upsert: true },
    );
    return reply({ ok: true });
  } catch (error: any) {
    if (error.code === 11000)
      return reply({ error: "Record unavailable" }, 409);
    throw error;
  }
}

export const PUT = POST;

export async function DELETE(request: Request) {
  const user = await requestAccount(request);
  if (!user) return reply({ error: "Sign in required" }, 401);
  if (!sameOrigin(request)) return reply({ error: "Forbidden" }, 403);
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string")
    return reply({ error: "Invalid record" }, 400);
  const records = await collection("records");
  const result = await records.deleteOne({ _id: body.id, owner: user.id });
  return reply({ ok: !!result.deletedCount }, result.deletedCount ? 200 : 404);
}
