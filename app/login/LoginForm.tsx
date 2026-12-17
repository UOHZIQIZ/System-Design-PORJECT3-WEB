"use client";
import Brand from "../Brand";
import { isPages, clientPath, pageAccount } from "../session";
import { useEffect, useState } from "react";
const messages: Record<string, string> = {
  invalid: "Check your username and password length.",
  mismatch: "The passwords do not match.",
  taken: "That username is taken. Try another one.",
  credentials: "Incorrect username or password. Try again.",
  limited: "Too many attempts. Try again in a minute.",
  unavailable: "We couldn’t connect. Please try again.",
  expired: "Please sign in again to open your workspace.",
  current: "The current password is incorrect.",
  reuse: "Choose a different new password.",
  registered: "Account created. Sign in to open your workspace.",
  signedout: "You’ve signed out.",
  changed: "Password updated. Sign in again on each device.",
};
function Password({
  label,
  name,
  fresh,
}: {
  label: string;
  name: string;
  fresh: boolean;
}) {
  const [show, toggle] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={name}>{label}</label>
      <div>
        <input
          id={name}
          name={name}
          type={show ? "text" : "password"}
          required
          autoComplete={fresh ? "new-password" : "current-password"}
          maxLength={72}
          placeholder={
            fresh
              ? "At least 12 characters"
              : "Enter your password"
          }
        />
        <button
          type="button"
          aria-label={
            (show ? ("Hide ") : "Show ") + label
          }
          aria-pressed={show}
          onClick={() => toggle(!show)}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.65"
            aria-hidden="true"
          >
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {show && <path d="M3 3L21 21" />}
          </svg>
        </button>
      </div>
    </div>
  );
}
export default function LoginForm({
  mode,
  next,
  error,
  notice,
}: {
  mode: string;
  next: string;
  error: string;
  notice: string;
}) {
  const [problem, setProblem] = useState(error),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    function reset() {
      setBusy(false);
    }
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const register = mode === "register",
    change = mode === "password",
    fresh = register || change;
  const alternate =
    "/login?" +
    new URLSearchParams({
      return_to: next,
      ...(!fresh && { mode: "register" }),
    });
  const title = change
    ? "Change password"
    : register
      ? "Create your account"
      : "Welcome back";
  const action = change
    ? "Update password"
    : register
      ? "Create account"
      : "Sign in";
  const msg = problem || notice;
  return (
    <div className="auth-view" lang="en">
      <header>
        <Brand
          tagline={"A little space for big ideas."}
        />
      </header>
      <main className="auth-sheet">
        <div className="eyebrow">
          {"COLLECT. CONNECT. CREATE."}
        </div>
        <h1>{title}</h1>
        <p>
          {change
            ? "This signs you out on all devices."
            : register
              ? "Keep your coursework in one private workspace."
              : "Sign in to your Research workspace."}
        </p>
        {Object.hasOwn(messages, msg) && (
          <div role={problem ? "alert" : "status"}>
            {messages[msg]}
          </div>
        )}
        <form
          method="post"
          action={
            "/account/" +
            (change ? "password" : register ? "register" : "sign-in")
          }
          onSubmit={(e) => {
            const data = new FormData(e.currentTarget),
              pass = String(data.get("password"));
            const fail = (key: string) => {
              e.preventDefault();
              setProblem(key);
            };
            if (
              (fresh && Array.from(pass).length < 12) ||
              new TextEncoder().encode(pass).length > 72
            )
              return fail("invalid");
            if (fresh && pass !== data.get("confirm_password"))
              return fail("mismatch");
            if (busy) return e.preventDefault();
            setBusy(true);
            if (isPages()) {
              e.preventDefault();
              void pageAccount(change ? "password" : register ? "register" : "sign-in", data).catch(() => {
                setProblem("unavailable");
                setBusy(false);
              });
            }
          }}
        >
          <input type="hidden" name="return_to" value={next} />
          {change ? (
            <Password
              label={"Current password"}
              name="current_password"
              fresh={false}
            />
          ) : (
            <div className="auth-field">
              <label htmlFor="username">{"Username"}</label>
              <input
                id="username"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                minLength={3}
                maxLength={40}
                placeholder={"Enter your username"}
                pattern={
                  register ? "[a-zA-Z0-9][a-zA-Z0-9_.\\-]{2,39}" : undefined
                }
              />
              {register && (
                <small>
                  {"3–40 characters. Start with a letter or number. Dots, hyphens and underscores are allowed."}
                </small>
              )}
            </div>
          )}
          <Password
            name="password"
            label={change ? "New password" : "Password"}
            fresh={fresh}
          />
          {fresh && (
            <>
              <small>
                {"Use at least 12 characters, up to 72 bytes."}
              </small>
              <Password
                name="confirm_password"
                label={"Confirm password"}
                fresh
              />
            </>
          )}
          <button className="primary auth-submit" disabled={busy}>
            {busy ? "Please wait…" : action}
          </button>
        </form>
        <footer>
          {change
            ? ""
            : register
              ? "Already have an account? "
              : "New to Research? "}
          <a href={clientPath(change ? "/" : alternate)}>
            {change
              ? "Back to workspace"
              : register
                ? "Sign in"
                : "Create an account"}
          </a>
        </footer>
      </main>
    </div>
  );
}
