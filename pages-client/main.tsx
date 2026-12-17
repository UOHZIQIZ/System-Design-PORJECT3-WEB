import { createRoot } from "react-dom/client";
import Workspace from "../app/Workspace";
import LoginForm from "../app/login/LoginForm";
import { pageToken, clientPath } from "../app/session";

const q = new URLSearchParams(location.search);
const login = q.get("view") === "login";
const next = q.get("return_to") || "/";
const safeNext = next === "/" || next.startsWith("/?") ? next : "/";
const notice = q.has("registered") ? "registered" : q.has("changed") ? "changed" : q.has("signedout") ? "signedout" : "";

navigator.serviceWorker?.addEventListener("message", (e) => {
  if (e.data?.type === "research-token") e.ports[0]?.postMessage(pageToken());
});
async function start() {
  if ("serviceWorker" in navigator) {
    try { await navigator.serviceWorker.register("./research-worker.js"); await navigator.serviceWorker.ready; } catch { /* core workspace still works */ }
  }
  if (!login && !pageToken()) {
    location.replace(clientPath("/login?return_to=" + encodeURIComponent("/" + location.search)));
    return;
  }
  const mode = q.get("mode") || "";
  createRoot(document.getElementById("root")!).render(
    login ? <LoginForm mode={mode} next={safeNext} error={q.get("error") || ""} notice={notice} /> : <Workspace />
  );
}
void start();
