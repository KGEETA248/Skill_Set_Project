const base = import.meta.env.VITE_API_BASE_URL || "/api/v1";
export async function get(path) {
  const response = await fetch(base + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.code || "Request failed");
  return body.data;
}
