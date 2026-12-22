const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const KEY = "nivaas.tokens";

export const tokens = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || null;
    } catch {
      return null;
    }
  },
  set(t) {
    try {
      localStorage.setItem(KEY, JSON.stringify(t));
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {}
  },
};

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.detail || firstFieldError(data) || `Request failed (${status})`);
    this.status = status;
    this.data = data;
  }
}

function firstFieldError(data) {
  if (!data || typeof data !== "object") return null;
  const v = Object.values(data)[0];
  return Array.isArray(v) ? v[0] : typeof v === "string" ? v : null;
}

let refreshing = null;

async function refreshAccess() {
  const t = tokens.get();
  if (!t?.refresh) return null;
  refreshing ??= fetch(`${BASE}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: t.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) throw new Error("refresh failed");
      const data = await r.json();
      const next = { access: data.access, refresh: data.refresh || t.refresh };
      tokens.set(next);
      return next.access;
    })
    .catch(() => {
      tokens.clear();
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api(path, { method = "GET", body, auth = true, retry = true } = {}) {
  const form = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = form ? {} : { "Content-Type": "application/json" };
  const t = tokens.get();
  if (auth && t?.access) headers.Authorization = `Bearer ${t.access}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body ? (form ? body : JSON.stringify(body)) : undefined });
  } catch {
    throw new ApiError(0, { detail: "Can't reach the server. Is the backend running?" });
  }

  if (res.status === 401 && auth && retry && t?.refresh) {
    const access = await refreshAccess();
    if (access) return api(path, { method, body, auth, retry: false });
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const authApi = {
  register: (body) => api("/auth/register/", { method: "POST", body, auth: false }),
  login: (email, password) => api("/auth/login/", { method: "POST", body: { email, password }, auth: false }),
  forgot: (email) => api("/auth/password/forgot/", { method: "POST", body: { email }, auth: false }),
  reset: (uid, token, password) => api("/auth/password/reset/", { method: "POST", body: { uid, token, password }, auth: false }),
  me: () => api("/auth/me/"),
  updateMe: (patch) => api("/auth/me/", { method: "PATCH", body: patch }),
};

export const geoApi = {
  localities: (city = "hyderabad", q = "") =>
    api(`/geo/localities/?city=${encodeURIComponent(city)}&q=${encodeURIComponent(q)}`, { auth: false }),
  resolve: (lat, lng) => api(`/geo/localities/resolve/?lat=${lat}&lng=${lng}`, { auth: false }),
};

const qs = (params = {}) => {
  const q = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false);
  return q.length ? `?${new URLSearchParams(q).toString()}` : "";
};

export const providersApi = {
  categories: (group) => api(`/provider-categories/${qs({ group })}`, { auth: false }),
  list: (params) => api(`/providers/${qs({ limit: 100, ...params })}`, { auth: false }),
  get: (key) => api(`/providers/${encodeURIComponent(key)}/`),
  me: () => api("/providers/me/"),
  create: (body) => api("/providers/me/", { method: "POST", body }),
  update: (body) => api("/providers/me/", { method: "PATCH", body }),
  submit: () => api("/providers/me/submit/", { method: "POST" }),
  setAvailable: (is_available) => api("/providers/me/availability/", { method: "POST", body: { is_available } }),
  uploadDoc: (docType, file) => {
    const fd = new FormData();
    fd.append("doc_type", docType);
    fd.append("file", file);
    return api("/providers/me/documents/", { method: "POST", body: fd });
  },
  deleteDoc: (id) => api(`/providers/me/documents/${id}/`, { method: "DELETE" }),
  uploadLogo: (file) => api("/providers/me/logo/", { method: "POST", body: formWith({ image: file }) }),
  removeLogo: () => api("/providers/me/logo/", { method: "DELETE" }),
  uploadGallery: (files) => api("/me/photos/", { method: "POST", body: formWith({ images: files }) }),
  team: () => api("/providers/me/team/"),
  invite: (body) => api("/providers/me/team/", { method: "POST", body }),
  removeMember: (id) => api(`/providers/me/team/${id}/`, { method: "DELETE" }),
  reviews: (slug) => api(`/providers/${encodeURIComponent(slug)}/reviews/`),
  review: (slug, body) => api(`/providers/${encodeURIComponent(slug)}/reviews/`, { method: "POST", body }),
  queue: (status = "to_verify") => api(`/moderation/providers/${qs({ status, limit: 100 })}`),
  moderate: (id, action, reason) => api(`/moderation/providers/${id}/${action}/`, { method: "POST", body: reason ? { reason } : {} }),
};

function formWith(fields) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => [].concat(v).forEach((x) => fd.append(k, x)));
  return fd;
}

/** Lands, shop products, property listings and past work. kind: "lands" | "products" | "listings" | "portfolio" */
export const listingsApi = {
  list: (kind, params) => api(`/${kind}/${qs({ limit: 100, ...params })}`, { auth: false }),
  get: (kind, id) => api(`/${kind}/${id}/`, { auth: false }),
  mine: (kind) => api(`/me/${kind}/${qs({ limit: 200 })}`),
  create: (kind, body) => api(`/me/${kind}/`, { method: "POST", body }),
  update: (kind, id, body) => api(`/me/${kind}/${id}/`, { method: "PATCH", body }),
  remove: (kind, id) => api(`/me/${kind}/${id}/`, { method: "DELETE" }),
  uploadPhotos: (kind, id, files, rooms = []) => api(`/me/${kind}/${id}/photos/`, { method: "POST", body: formWith({ images: files, rooms }) }),
  deletePhoto: (photoId) => api(`/me/photos/${photoId}/`, { method: "DELETE" }),
};

export const unitsApi = {
  update: (listingId, unitId, body) => api(`/me/listings/${listingId}/units/${unitId}/`, { method: "PATCH", body }),
  bulk: (listingId, body) => api(`/me/listings/${listingId}/units/bulk/`, { method: "POST", body }),
  regenerate: (listingId) => api(`/me/listings/${listingId}/units/regenerate/`, { method: "POST" }),
};

/** Conversations: enquiries, bookings and job requests. box: "inbox" (partner) | "sent" (customer) */
export const threadsApi = {
  list: (params) => api(`/threads/${qs({ limit: 100, ...params })}`),
  get: (id) => api(`/threads/${id}/`),
  create: (body) => api("/threads/", { method: "POST", body }),
  send: (id, body) => api(`/threads/${id}/messages/`, { method: "POST", body: { body } }),
  setStatus: (id, status) => api(`/threads/${id}/status/`, { method: "POST", body: { status } }),
  unread: () => api("/threads/unread/"),
};

export const meApi = {
  wishlist: () => api("/me/wishlist/"),
  addWish: (item_type, item_id) => api("/me/wishlist/", { method: "POST", body: { item_type, item_id } }),
  removeWish: (item_type, item_id) => api(`/me/wishlist/${item_type}/${encodeURIComponent(item_id)}/`, { method: "DELETE" }),
  places: () => api("/me/places/"),
  addPlace: (body) => api("/me/places/", { method: "POST", body }),
  removePlace: (id) => api(`/me/places/${id}/`, { method: "DELETE" }),
  build: () => api("/me/build/"),
  saveBuild: (body) => api("/me/build/", { method: "PATCH", body }),
};

export const ordersApi = {
  mine: () => api(`/orders/${qs({ limit: 100 })}`),
  place: (body) => api("/orders/", { method: "POST", body }),
  shop: (status) => api(`/partner/orders/${qs({ status, limit: 100 })}`),
  setStatus: (id, status) => api(`/orders/${id}/status/`, { method: "POST", body: { status } }),
};

export const requirementsApi = {
  mine: () => api(`/me/requirements/${qs({ limit: 100 })}`),
  create: (body) => api("/me/requirements/", { method: "POST", body }),
  update: (id, body) => api(`/me/requirements/${id}/`, { method: "PATCH", body }),
  remove: (id) => api(`/me/requirements/${id}/`, { method: "DELETE" }),
  proposals: (id) => api(`/me/requirements/${id}/proposals/`),
  setProposal: (id, status) => api(`/proposals/${id}/status/`, { method: "POST", body: { status } }),
  opportunities: (matching) => api(`/opportunities/${qs({ matching: matching ? 1 : "", limit: 100 })}`),
  propose: (id, body) => api(`/opportunities/${id}/propose/`, { method: "POST", body }),
  myProposals: () => api("/me/proposals/"),
};

export const buildApi = {
  steps: (all) => api(`/build-steps/${qs({ all: all ? 1 : "" })}`, { auth: !!all }),
  saveSteps: (rows) => api("/build-steps/", { method: "PUT", body: rows }),
  prices: (locality) => api(`/estimator/prices/${qs({ locality })}`, { auth: false }),
  calibration: (params) => api(`/estimator/calibration/${qs(params)}`, { auth: false }),
};

export const adminApi = {
  metrics: () => api("/moderation/metrics/"),
  listings: (params) => api(`/moderation/listings/${qs(params)}`),
  hideListing: (kind, id, act) => api(`/moderation/listings/${kind}/${id}/${act}/`, { method: "POST" }),
  reviews: () => api(`/moderation/reviews/${qs({ limit: 100 })}`),
  setReview: (id, action) => api("/moderation/reviews/", { method: "POST", body: { id, action } }),
  prices: () => api("/moderation/prices/"),
  addPrices: (rows) => api("/moderation/prices/", { method: "POST", body: rows }),
};

export const assistantApi = {
  chat: (body) => api("/assistant/chat/", { method: "POST", body }),
  feedback: (id, helpful) => api("/assistant/feedback/", { method: "POST", body: { id, helpful } }),
};
