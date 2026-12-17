import { createHash } from "node:crypto";
import { collection } from "./storage";

export const cookieName = "research-session";
export const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export const origin = new URL(process.env.APP_ORIGIN || "http://127.0.0.1:3000")
  .origin;
export const pagesOrigin = "https://uohziqiz.github.io";
export const fromPages = (request: Request) =>
  request.headers.get("origin") === pagesOrigin &&
  request.headers.get("x-research-client") === "pages";
export const sameOrigin = (request: Request) =>
  request.headers.get("origin") === origin || fromPages(request);
export function requestCookie(request: Request) {
  if (request.headers.get("origin") === pagesOrigin) {
    const token = fromPages(request) && request.headers.get("authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    return token ? cookieName + "=" + token : null;
  }
  return request.headers.get("cookie");
}
export const usernamePattern = /^[a-z0-9][a-z0-9_.-]{2,39}$/;

export function safeReturn(value: unknown) {
  return typeof value === "string" && (value === "/" || value.startsWith("/?"))
    ? value
    : "/";
}

export function sessionId(cookie: string | null) {
  const token = cookie?.match(
    /(?:^|;\s*)research-session=([0-9a-f]{64})(?:;|$)/,
  )?.[1];
  return token ? digest(token) : "";
}

export async function account(cookie: string | null) {
  const id = sessionId(cookie);
  if (!id) return null;
  const session = await (
    await collection("sessions")
  ).findOne({ _id: id, expires: { $gt: new Date() } });
  if (!session) return null;
  const user = await (
    await collection("users")
  ).findOne({ _id: session.owner, version: session.version });
  if (!user) return null;
  return { id: user._id, username: String(user.username) };
}

export async function requestAccount(request: Request) {
  const user = await account(requestCookie(request));
  const expected = request.headers.get("x-research-account");
  return user && (!expected || expected === user.id) ? user : null;
}
