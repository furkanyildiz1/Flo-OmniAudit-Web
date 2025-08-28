const BASE = (import.meta.env.VITE_API_URL || "http://localhost:4000/api").replace(/\/+$/, "");

function log(url: string, init?: RequestInit) {
  console.debug("[API]", init?.method || "GET", url);
}

async function req(path: string, init?: RequestInit) {
  const url = `${BASE}${path.startsWith("/") ? "" : "/"}${path}`;
  log(url, init);
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init
  });
  if (!res.ok) {
    const text = await res.text().catch(()=> "");
    throw new Error(`${res.status} ${res.statusText} ${text || ""}`.trim());
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
export const api = {
  get: (p: string) => req(p),
  post: (p: string, body: unknown) => req(p, { method: "POST", body: JSON.stringify(body) }),
  put: (p: string, body: unknown) => req(p, { method: "PUT", body: JSON.stringify(body) }),
   patch: (p: string, body: unknown)=> req(p, { method: "PATCH", body: JSON.stringify(body) }), // <-- ek
  del: (p: string) => req(p, { method: "DELETE" })
};
