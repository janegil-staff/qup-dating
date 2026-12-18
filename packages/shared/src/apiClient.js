// packages/shared/src/apiClient.js
// One API client for the website and the app.
//   web:    createApi({ baseUrl: "" })                      → same origin, httpOnly cookie
//   mobile: createApi({ baseUrl: API_URL, getToken })        → Bearer token from SecureStore

export class ApiError extends Error {
  constructor(status, code, detail) {
    super(code);
    this.status = status;
    this.code = code;
    this.detail = detail; // the technical reason, for development builds
  }
}

export function createApi({ baseUrl = "", getToken, timeoutMs = 20000 } = {}) {
  async function request(method, path, body) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = getToken ? await getToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;

    // Give up after a while: an address that doesn't answer (e.g. a phone trying "localhost") would otherwise
    // wait a minute or more with nothing on screen
    const abort = typeof AbortController === "function" ? new AbortController() : null;
    const timer = abort && setTimeout(() => abort.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(`${baseUrl}/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "include",
        signal: abort?.signal,
      });
    } catch (err) {
      const why = abort?.signal.aborted ? `no answer in ${timeoutMs / 1000} s` : (err?.message ?? String(err));
      throw new ApiError(0, "errors.offline", `${baseUrl || "this site"}/api${path}: ${why}`);
    } finally {
      if (timer) clearTimeout(timer);
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, data?.error ?? "errors.generic");
    return data;
  }

  return {
    request, // for helpers below that build their own calls
    // Auth
    register: (input) => request("POST", "/auth/register", input),
    login: (input) => request("POST", "/auth/login", input),
    logout: () => request("POST", "/auth/logout"),
    me: () => request("GET", "/auth/me"),
    // { provider: "google" | "apple", idToken, name? } → { token, user } or { needsProfile, signupToken, name, email }
    social: (input) => request("POST", "/auth/social", input),
    socialComplete: (input) => request("POST", "/auth/social/complete", input),
    forgotPassword: (email) => request("POST", "/auth/forgot-password", { email }),
    resetPassword: (token, password) => request("POST", "/auth/reset-password", { token, password }),
    // Confirming the email after sign-up: { user } when the code is right
    verifyEmail: (code) => request("POST", "/auth/verify-email", { code }),
    resendCode: () => request("POST", "/auth/resend-code"),
    deleteAccount: (password) => request("DELETE", "/account", { password }),
    // Account settings
    changePassword: (currentPassword, newPassword) => request("POST", "/account/password", { currentPassword, newPassword }), // → { token, user }
    changeEmail: (email, password) => request("POST", "/account/email", { email, password }), // emails a code to the new address
    confirmEmailChange: (code) => request("POST", "/account/email/confirm", { code }), // → { user }
    setPaused: (paused) => request("PUT", "/account/pause", { paused }), // → { user }
    // { showActive?, notify?: { messages?, matches?, likes? } } → { user }
    updateSettings: (settings) => request("PUT", "/account/settings", settings),
    emailMyData: () => request("POST", "/account/export-email"),
    exportUrl: `${baseUrl}/api/account/export`, // the website links here to download the file

    // Profile
    updateProfile: (patch) => request("PUT", "/profile", patch),
    updateLocation: (coords) => request("PUT", "/profile/location", coords), // { lat, lng }
    setCity: (cityId) => request("PUT", "/profile/location", { cityId }),
    searchCities: (q) => request("GET", `/cities?q=${encodeURIComponent(q)}`).then((r) => r.cities),

    // Discover + likes
    discover: () => request("GET", "/discover"),
    picks: () => request("GET", "/discover/picks"), // today's picks, each with reasons
    // extra: { about: { prompt } | { photo: index }, comment } to like one thing of theirs, with a comment
    like: (to, extra = {}) => request("POST", "/likes", { to, action: "like", ...extra }),
    pass: (to) => request("POST", "/likes", { to, action: "pass" }),
    superLike: (to, extra = {}) => request("POST", "/likes", { to, action: "superlike", ...extra }),
    undo: (to) => request("DELETE", `/likes/${to}`),
    likesReceived: () => request("GET", "/likes/received"),

    // Matches + chat
    matches: () => request("GET", "/matches"),
    unread: () => request("GET", "/matches/unread"),
    startCall: (matchId) => request("POST", `/matches/${matchId}/call`),
    incomingCall: () => request("GET", "/calls/incoming"),
    acceptCall: (callId) => request("POST", `/calls/${callId}/accept`),
    declineCall: (callId) => request("POST", `/calls/${callId}/decline`),
    endCall: (callId) => request("POST", `/calls/${callId}/end`),
    unmatch: (matchId) => request("POST", `/matches/${matchId}/unmatch`),
    messages: (matchId, after) =>
      request("GET", `/matches/${matchId}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`),
    sendMessage: (matchId, text) => request("POST", `/matches/${matchId}/messages`, { text }),
    sendGif: (matchId, gif) => request("POST", `/matches/${matchId}/messages`, { gif }),
    react: (matchId, messageId, emoji) => request("POST", `/matches/${matchId}/messages/${messageId}/reaction`, { emoji }),
    deleteMessage: (matchId, messageId) => request("DELETE", `/matches/${matchId}/messages/${messageId}`),
    chatPhotoSign: (matchId) => request("POST", `/matches/${matchId}/photo-sign`),
    gifs: (q = "", page = 1) => request("GET", `/gifs?q=${encodeURIComponent(q)}&page=${page}`),
    gifsEnabled: () => request("GET", "/gifs?probe=1").then((r) => r.enabled),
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

    // Verified profile: start picks a pose and signs the selfie upload; submit sends it for review
    verifyStart: () => request("POST", "/verification/start"),
    verifySubmit: (publicId) => request("POST", "/verification", { publicId }),

    // Safety
    block: (userId) => request("POST", "/safety/block", { userId }),
    report: (userId, reason, details) => request("POST", "/safety/report", { userId, reason, details }),

    // Admin (role "admin" only)
    adminSummary: () => request("GET", "/admin/summary"),
    adminReports: (status = "open") => request("GET", `/admin/reports?status=${encodeURIComponent(status)}`),
    adminReport: (id) => request("GET", `/admin/reports/${id}`),
    adminResolve: (id, action, note) => request("POST", `/admin/reports/${id}/resolve`, { action, note }),
    adminUnban: (userId) => request("POST", `/admin/users/${userId}/unban`),
    adminVerifications: () => request("GET", "/admin/verifications"),
    adminVerify: (userId, action, reason) => request("POST", `/admin/verifications/${userId}`, { action, reason }),
    adminPhotos: () => request("GET", "/admin/photos"),
    adminPhotoDecision: (userId, url, action) => request("POST", "/admin/photos", { userId, url, action }),
    adminUsers: ({ q = "", filter = "all", page = 1 } = {}) =>
      request("GET", `/admin/users?${new URLSearchParams({ q, filter, page: String(page) })}`),
    adminUser: (id) => request("GET", `/admin/users/${id}`),
    adminBan: (id, reason) => request("POST", `/admin/users/${id}/ban`, { reason }),
    adminSetRole: (id, role) => request("POST", `/admin/users/${id}/role`, { role }),
    adminDeleteUser: (id) => request("DELETE", `/admin/users/${id}`),
    adminSeed: () => request("GET", "/admin/seed"),
    adminSeedRun: (action) => request("POST", "/admin/seed", { action }),
  };
}

/**
 * Uploads one photo straight to Cloudinary with a signature from the API, then adds it to the
 * profile. Returns { user }.
 * `file` is a File/Blob on the web, or { uri, name, type } in React Native.
 */
/** Uploads straight to Cloudinary with a signature from the API. Returns the public id. */
async function uploadSigned(s, file) {
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", s.apiKey);
  form.append("timestamp", String(s.timestamp));
  form.append("public_id", s.public_id);
  form.append("asset_folder", s.asset_folder);
  if (s.type) form.append("type", s.type); // "authenticated": only viewable through signed links
  form.append("signature", s.signature);
  let res;
  try {
    res = await fetch(s.uploadUrl, { method: "POST", body: form });
  } catch (err) {
    console.warn(`Photo upload failed: ${err?.message ?? err}`);
    throw new ApiError(0, "errors.photoUpload", `network: ${err?.message ?? err}`);
  }
  if (!res.ok) {
    // Cloudinary says why in { error: { message } }; log it so a failed upload can be traced
    const why = await Promise.resolve()
      .then(() => res.json())
      .then((b) => b?.error?.message, () => "");
    console.warn(`Photo upload failed (${res.status})${why ? `: ${why}` : ""}`);
    throw new ApiError(res.status, "errors.photoUpload", `Cloudinary ${res.status}${why ? `: ${why}` : ""}`);
  }
  return s.public_id;
}

/** Sends a photo in a chat. `file` as for uploadPhoto. Returns { message }. */
export async function sendChatPhoto(api, matchId, file) {
  const s = await api.chatPhotoSign(matchId);
  const photo = await uploadSigned(s, file);
  return api.request("POST", `/matches/${matchId}/messages`, { photo });
}

/** Uploads the verification selfie for the pose from verifyStart (`started`). Returns { user }. */
export async function submitSelfie(api, started, file) {
  const publicId = await uploadSigned(started.upload, file);
  return api.verifySubmit(publicId);
}

export async function uploadPhoto(api, file) {
  const s = await api.photoSign();
  return api.addPhoto(await uploadSigned(s, file));
}
