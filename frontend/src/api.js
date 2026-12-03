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

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      throw new Error("Server request timed out. Please try again.");
    }
    throw new Error("Unable to reach the banking server. Please check your connection and try again.");
  }
  clearTimeout(timer);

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

export async function downloadPdfStatement(period = "monthly") {
  const token = getToken();
  const res = await fetch(`${API_BASE}/transactions/export-pdf?period=${encodeURIComponent(period)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || "Unable to export PDF statement.");
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  a.href = url;
  a.download = `Meridian_${period === "weekly" ? "Weekly" : "Monthly"}_Statement_${stamp}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
