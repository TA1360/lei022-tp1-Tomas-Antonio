const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");

async function request(path, options = {}) {
    let response;

    try {
    response = await fetch(`${BASE_URL}${path}`, {
        headers: {
        "Content-Type": "application/json",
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
        `Erro HTTP ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.details = data;
    throw err;
    }

    return data;
}

export const api = {
  // Categorias
    getCategories: () => request("/api/categories"),
    createCategory: (payload) =>
    request("/api/categories", {
        method: "POST",
        body: JSON.stringify(payload),
    }),
    updateCategory: (id, payload) =>
    request(`/api/categories/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    }),
    deleteCategory: (id) =>
    request(`/api/categories/${id}`, {
        method: "DELETE",
    }),

  // Itens (com filtro opcional por nome)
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