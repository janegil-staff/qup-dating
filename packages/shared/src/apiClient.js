// packages/shared/src/apiClient.js
// One API client for the website and the app.
//   web:    createApi({ baseUrl: "" })                      → same origin, httpOnly cookie
//   mobile: createApi({ baseUrl: API_URL, getToken })        → Bearer token from SecureStore

export class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export function createApi({ baseUrl = "", getToken } = {}) {
  async function request(method, path, body) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = getToken ? await getToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;

    let res;
    try {
      res = await fetch(`${baseUrl}/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "include",
      });
    } catch {
      throw new ApiError(0, "errors.generic");
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, data?.error ?? "errors.generic");
    return data;
  }

  return {
    // Auth
    register: (input) => request("POST", "/auth/register", input),
    login: (input) => request("POST", "/auth/login", input),
    logout: () => request("POST", "/auth/logout"),
    me: () => request("GET", "/auth/me"),

    // Profile
    updateProfile: (patch) => request("PUT", "/profile", patch),
    updateLocation: (coords) => request("PUT", "/profile/location", coords),

    // Discover + likes
    discover: () => request("GET", "/discover"),
    like: (to) => request("POST", "/likes", { to, action: "like" }),
    pass: (to) => request("POST", "/likes", { to, action: "pass" }),

    // Matches + chat
    matches: () => request("GET", "/matches"),
    messages: (matchId, after) =>
      request("GET", `/matches/${matchId}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`),
    sendMessage: (matchId, text) => request("POST", `/matches/${matchId}/messages`, { text }),

    // Safety
    block: (userId) => request("POST", "/safety/block", { userId }),
    report: (userId, reason, details) => request("POST", "/safety/report", { userId, reason, details }),
  };
}
