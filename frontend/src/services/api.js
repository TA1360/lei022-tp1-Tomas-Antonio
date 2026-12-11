const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");
const TOKEN_KEY = "lei022_tp5_token";

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  let response;
  const token = getAuthToken();

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    const err = new Error("Não foi possível ligar à API. Verifica se o servidor backend está em execução.");
    err.status = 0;
    err.isNetworkError = true;
    throw err;
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => "");
    data = text || null;
  }

  if (!response.ok) {
    const message =
      (data && (data.detail || data.message || data.title || data.error)) ||
      (response.status === 401
        ? "Sessão inválida ou expirada. Inicia sessão novamente."
        : response.status === 403
        ? "Acesso negado: não tens permissão para esta operação."
        : `Erro HTTP ${response.status}`);

    const err = new Error(message);
    err.status = response.status;
    err.details = data;
    throw err;
  }

  return data;
}

export const api = {
  // Autenticação
  register: (payload) =>
    request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request("/api/auth/logout", {
      method: "POST",
    }),

  // Categorias
  getCategories: () => request("/api/categories"),
  createCategory: (payload) =>
    request("/api/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Itens
  getItems: (nameFilter = "") => {
    const query = nameFilter.trim()
      ? `?name=${encodeURIComponent(nameFilter.trim())}`
      : "";
    return request(`/api/items${query}`);
  },
  getItemById: (id) => request(`/api/items/${id}`),
  createItem: (payload) =>
    request("/api/items", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateItem: (id, payload) =>
    request(`/api/items/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteItem: (id) =>
    request(`/api/items/${id}`, {
      method: "DELETE",
    }),
};
