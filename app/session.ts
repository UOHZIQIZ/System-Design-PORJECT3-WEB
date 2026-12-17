let account = "";
export const pagesBase = "/System-Design-PORJECT3-WEB";
export const backendOrigin = "https://system-design-porject-3-web.vercel.app";
export const isPages = () => typeof window !== "undefined" &&
  location.origin === "https://uohziqiz.github.io" &&
  (location.pathname === pagesBase || location.pathname.startsWith(pagesBase + "/"));
const sessionKey = "research-p3-session";
export function pageToken() { return sessionStorage.getItem(sessionKey) || ""; }
export function clientPath(path: string) {
  if (!isPages()) return path;
  if (path.startsWith("/login")) return pagesBase + "/?view=login" + (path.includes("?") ? "&" + path.split("?").slice(1).join("?") : "");
  return pagesBase + path;
}
export function mediaPath(path: string) {
  const native = path.startsWith(pagesBase + "/api/") ? path.slice(pagesBase.length) : path;
  return isPages() && native.startsWith("/api/") ? pagesBase + native : native;
}
export async function apiFetch(path: string, init: RequestInit = {}) {
  if (!isPages()) return fetch(path, { ...init, cache: "no-store" });
  if (!path.startsWith("/api/") && !path.startsWith("/account/")) throw Error("Invalid API path");
  const headers = new Headers(init.headers);
  headers.set("X-Research-Client", "pages");
  const token = pageToken();
  if (token) headers.set("Authorization", "Bearer " + token);
  return fetch(backendOrigin + path, { ...init, headers, credentials: "omit", cache: "no-store" });
}
export async function pageAccount(action: string, data: FormData = new FormData()) {
  const body = new URLSearchParams();
  data.forEach((v,k) => { if (typeof v === "string") body.append(k,v); });
  const response = await apiFetch("/account/" + action, { method: "POST", body });
  if (!response.ok) throw Error("Account unavailable");
  const result = await response.json();
  if (typeof result.token === "string") {
    if (result.token) sessionStorage.setItem(sessionKey, result.token);
    else sessionStorage.removeItem(sessionKey);
  }
  if (typeof result.path !== "string" || !result.path.startsWith("/") || result.path.startsWith("//")) throw Error("Invalid account response");
  location.assign(clientPath(result.path));
}
export function setAccount(id: string) { account = id; }
export function draftOwner() { return account; }
export async function workspaceFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("X-Research-Account", account);
  const response = await apiFetch(path, { ...init, headers });
  if (response.status === 401) {
    if (isPages()) sessionStorage.removeItem(sessionKey);
    location.replace(clientPath("/login?error=expired"));
  }
  return response;
}
