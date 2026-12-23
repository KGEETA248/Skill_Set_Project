const base = import.meta.env.VITE_API_BASE_URL || "/api/v1";
async function request(path, options) {
  const response = await fetch(base + path, {
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
    ...options,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.data) {
    const error = new Error(
      result?.error?.message ||
        "Account service unavailable. Please try again.",
    );
    error.status = response.status;
    throw error;
  }
  return result.data;
}
export async function account(path, body, method = "POST") {
  if (!body) return request(path);
  const { csrf } = await request("/auth/csrf");
  return request(path, {
    method,
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
    body: JSON.stringify(body),
  });
}
export const dashboard = (user) => "/" + user.role.toLowerCase() + "/dashboard";
export const destination = (user) =>
  user.mustChange ? "/change-password" : dashboard(user);
