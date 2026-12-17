import { requestAccount } from "../../../lib/accounts";

export async function GET(request: Request) {
  const user = await requestAccount(request);
  return Response.json(user, {
    status: user ? 200 : 401,
    headers: { "Cache-Control": "no-store" },
  });
}
