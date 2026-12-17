import { safeReturn, account } from "../../lib/accounts";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";
export const dynamic = "force-dynamic";
export const metadata = { title: "Account · Research" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams;
  const user = await account((await headers()).get("cookie"));
  if (q.mode === "password" && !user) redirect("/login?error=expired");
  if (user && q.mode !== "password" && !q.error)
    redirect(safeReturn(q.return_to));
  return (
    <LoginForm
      mode={q.mode}
      next={safeReturn(q.return_to)}
      error={q.error}
      notice={
        q.changed
          ? "changed"
          : q.registered
            ? "registered"
            : q.signedout
              ? "signedout"
              : ""
      }
    />
  );
}
