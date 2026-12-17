import { randomBytes, randomUUID } from "node:crypto";
import { hash, compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { collection } from "../../../lib/storage";
import {
  account,
  cookieName,
  fromPages,
  requestCookie,
  digest,
  origin,
  safeReturn,
  sameOrigin,
  sessionId,
  usernamePattern,
} from "../../../lib/accounts";

function redirectPage(path: string, token?: string) {
  const response = NextResponse.redirect(new URL(path, origin), 303);
  response.headers.set("Cache-Control", "no-store");
  if (token !== undefined)
    response.cookies.set(cookieName, token, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https:"),
      maxAge: token ? 28800 : 0,
    });
  return response;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  if (!sameOrigin(request))
    return new Response("Check APP_ORIGIN", { status: 403 });
  const { action } = await context.params;
  const cookie = requestCookie(request);
  function redirect(path: string, token?: string) {
    if (fromPages(request)) return NextResponse.json(
      { path, ...(token !== undefined ? { token } : {}) },
      { headers: { "Cache-Control": "no-store" } },
    );
    return redirectPage(path, token);
  }
  const register = action === "register";
  const change = action === "password";
  try {
    const sessions = await collection("sessions");
    if (action === "sign-out") {
      await sessions.deleteOne({ _id: sessionId(cookie) });
      return redirect("/login?signedout=1", "");
    }
    if (!register && !change && action !== "sign-in")
      return new Response(null, { status: 404 });
    const raw = await request.text();
    if (raw.length > 4096) return new Response(null, { status: 413 });
    const form = new URLSearchParams(raw);
    const next = safeReturn(form.get("return_to"));
    const query = new URLSearchParams({ return_to: next });
    if (register || change) query.set("mode", action);
    function fail(error: string) {
      query.set("error", error);
      return redirect("/login?" + query);
    }
    const current = change ? await account(cookie) : null;
    if (change && !current) return redirect("/login?error=expired", "");
    const username =
      current?.username || (form.get("username") || "").trim().toLowerCase();
    const password = form.get("password") || "";
    if (
      !usernamePattern.test(username) ||
      !password ||
      Buffer.byteLength(password) > 72 ||
      ((change || register) && Array.from(password).length < 12)
    )
      return fail("invalid");
    if ((change || register) && password !== form.get("confirm_password"))
      return fail("mismatch");

    const limits = await collection("limits");
    const bucket = digest(username + "-" + Math.floor(Date.now() / 60000));
    const limit = await limits.findOneAndUpdate(
      { _id: bucket },
      {
        $inc: { count: 1 },
        $setOnInsert: { expires: new Date(Date.now() + 120000) },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (!limit || limit.count > 12) return fail("limited");

    const users = await collection("users");
    if (register) {
      const passwordHash = await hash(password, 12);
      try {
        await users.insertOne({
          _id: randomUUID(),
          username,
          passwordHash,
          version: 1,
        });
      } catch (error: any) {
        if (error.code === 11000) return fail("taken");
        throw error;
      }
      return redirect(
        "/login?registered=1&return_to=" + encodeURIComponent(next),
      );
    }

    const user = await users.findOne({ username });
    const entered = change ? form.get("current_password") || "" : password;
    if (
      !user ||
      Buffer.byteLength(entered) > 72 ||
      !(await compare(entered, user.passwordHash))
    ) {
      return fail(change ? "current" : "credentials");
    }
    if (change) {
      if (entered === password) return fail("reuse");
      const result = await users.updateOne(
        { _id: user._id, version: user.version },
        {
          $set: { passwordHash: await hash(password, 12) },
          $inc: { version: 1 },
        },
      );
      if (!result.matchedCount) return redirect("/login?error=expired", "");
      await sessions.deleteMany({ owner: user._id, version: user.version });
      return redirect("/login?changed=1", "");
    }

    const token = randomBytes(32).toString("hex");
    await sessions.deleteOne({ _id: sessionId(cookie) });
    await sessions.insertOne({
      _id: digest(token),
      owner: user._id,
      version: user.version,
      expires: new Date(Date.now() + 28800000),
    });
    return redirect(next, token);
  } catch (error) {
    console.error("Research account operation failed", error instanceof Error ? error.name : "UnknownError");
    return redirect("/login?error=unavailable");
  }
}
