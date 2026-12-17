let account = "";
export function setAccount(id: string) {
  account = id;
}
export function draftOwner() {
  return account;
}
export async function workspaceFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("X-Research-Account", account);
  const response = await fetch(path, { ...init, headers, cache: "no-store" });
  if (response.status === 401) location.replace("/login?error=expired");
  return response;
}
