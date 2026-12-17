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
    forgotPassword: (email) => request("POST", "/auth/forgot-password", { email }),
    resetPassword: (token, password) => request("POST", "/auth/reset-password", { token, password }),
    deleteAccount: (password) => request("DELETE", "/account", { password }),

    // Profile
    updateProfile: (patch) => request("PUT", "/profile", patch),
    updateLocation: (coords) => request("PUT", "/profile/location", coords),

    // Discover + likes
    discover: () => request("GET", "/discover"),
    like: (to) => request("POST", "/likes", { to, action: "like" }),
    pass: (to) => request("POST", "/likes", { to, action: "pass" }),
    superLike: (to) => request("POST", "/likes", { to, action: "superlike" }),
    undo: (to) => request("DELETE", `/likes/${to}`),
    likesReceived: () => request("GET", "/likes/received"),

    // Matches + chat
    matches: () => request("GET", "/matches"),
    messages: (matchId, after) =>
      request("GET", `/matches/${matchId}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`),
    sendMessage: (matchId, text) => request("POST", `/matches/${matchId}/messages`, { text }),
    markRead: (matchId) => request("POST", `/matches/${matchId}/read`),

    // Real-time + push
    realtimeToken: () => request("GET", "/realtime/token").then((r) => r.token),
    addPushToken: (token) => request("POST", "/push-token", { token }),
    removePushToken: (token) => request("DELETE", "/push-token", { token }),

    // Photos (upload with uploadPhoto below)
    photoSign: () => request("POST", "/photos/sign"),
    addPhoto: (publicId) => request("POST", "/photos", { publicId }),
    deletePhoto: (index) => request("DELETE", `/photos/${index}`),
    orderPhotos: (order) => request("PUT", "/photos/order", { order }),

    // Safety
    block: (userId) => request("POST", "/safety/block", { userId }),
    report: (userId, reason, details) => request("POST", "/safety/report", { userId, reason, details }),

    // Admin (role "admin" only)
    adminSummary: () => request("GET", "/admin/summary"),
    adminReports: (status = "open") => request("GET", `/admin/reports?status=${encodeURIComponent(status)}`),
    adminReport: (id) => request("GET", `/admin/reports/${id}`),
    adminResolve: (id, action, note) => request("POST", `/admin/reports/${id}/resolve`, { action, note }),
    adminUnban: (userId) => request("POST", `/admin/users/${userId}/unban`),
  };
}

/**
 * Uploads one photo straight to Cloudinary with a signature from the API, then adds it to the
 * profile. Returns { user }.
 * `file` is a File/Blob on the web, or { uri, name, type } in React Native.
 */
export async function uploadPhoto(api, file) {
  const s = await api.photoSign();
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", s.apiKey);
  form.append("timestamp", String(s.timestamp));
  form.append("public_id", s.public_id);
  form.append("asset_folder", s.asset_folder);
  form.append("signature", s.signature);

  let res;
  try {
    res = await fetch(s.uploadUrl, { method: "POST", body: form });
  } catch {
    throw new ApiError(0, "errors.photoUpload");
  }
  if (!res.ok) throw new ApiError(res.status, "errors.photoUpload");
  return api.addPhoto(s.public_id);
}
