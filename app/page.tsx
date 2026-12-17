import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { account } from "../lib/accounts";
import Workspace from "./Workspace";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await account((await headers()).get("cookie"));
  if (!user) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      for (const item of Array.isArray(value) ? value : value ? [value] : [])
        query.append(key, item);
    }
    redirect(
      "/login?return_to=" + encodeURIComponent(query.size ? "/?" + query : "/"),
    );
  }
  return <Workspace />;
}
