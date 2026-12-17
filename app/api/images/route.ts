import { requestAccount, sameOrigin } from "../../../lib/accounts";
import { deleteFiles, loadFile, storeFile } from "../../../lib/storage";

const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const validKey = (key: unknown, owner: string): key is string =>
  typeof key === "string" &&
  key.startsWith(owner + "/") &&
  /^[\da-f-]{36}\/[\da-f-]{36}$/i.test(key);

export async function POST(request: Request) {
  const user = await requestAccount(request);
  if (!user || !sameOrigin(request))
    return new Response("Unauthorized", { status: 401 });
  const file = (await request.formData()).get("file");
  if (
    !(file instanceof File) ||
    !allowed.has(file.type) ||
    file.size > 8 * 1024 * 1024
  ) {
    return new Response("Choose a JPG, PNG, WebP or GIF under 8 MB", {
      status: 400,
    });
  }
  const key = user.id + "/" + crypto.randomUUID();
  await storeFile(key, await file.arrayBuffer(), file.type);
  return Response.json({ url: "/api/images?key=" + encodeURIComponent(key) });
}

export async function GET(request: Request) {
  const user = await requestAccount(request);
  const key = new URL(request.url).searchParams.get("key");
  if (!user || !validKey(key, user.id))
    return new Response("Unauthorized", { status: 401 });
  const file = await loadFile(key);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(file.body, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(request: Request) {
  const user = await requestAccount(request);
  if (!user || !sameOrigin(request))
    return new Response("Unauthorized", { status: 401 });
  const { url } = await request.json().catch(() => ({}));
  const key =
    typeof url === "string" &&
    new URL(url, request.url).searchParams.get("key");
  if (!validKey(key, user.id))
    return new Response("Unauthorized", { status: 401 });
  await deleteFiles([key]);
  return Response.json({ ok: true });
}
