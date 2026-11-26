const API_BASE = "/api";

export function getToken() {
  return localStorage.getItem("meridian_token");
}

export function setToken(token) {
  if (token) {
    localStorage.setItem("meridian_token", token);
  } else {
    localStorage.removeItem("meridian_token");
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data.detail === "string"
        ? data.detail
        : Array.isArray(data.detail)
        ? data.detail.map((d) => d.msg).join(", ")
        : "Request failed";
    throw new Error(msg);
  }
  return data;
}
