import { useCallback, useEffect, useState } from "react";
import { api, getAuthToken, setAuthToken } from "../services/api";
import StatusBanner from "../components/StatusBanner";
import ConfirmModal from "../components/ConfirmModal";
import ItemForm from "../components/ItemForm";
import AuthPanel from "../components/AuthPanel";

const USER_STORAGE_KEY = "lei022_tp5_user";

function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function DashboardPage() {
  const [user, setUser] = useState(() => (getAuthToken() ? getStoredUser() : null));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [securityNotice, setSecurityNotice] = useState("");

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);

  const [listStatus, setListStatus] = useState("loading");
  const [listError, setListError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [detailError, setDetailError] = useState("");

  const [editingItem, setEditingItem] = useState(null);
  const [submittingItem, setSubmittingItem] = useState(false);
  const [itemFormError, setItemFormError] = useState("");

  const [newCategoryName, setNewCategoryName] = useState("");
  const [submittingCategory, setSubmittingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isAuthenticated = Boolean(user && getAuthToken());
  const isAdmin = user?.role === "ADMIN";

  const persistUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  }, []);

  const handleAuthFailure = useCallback(
    (err) => {
      if (err?.status === 401) {
        setAuthToken(null);
        persistUser(null);
        setEditingItem(null);
        setSecurityNotice("A tua sessão expirou ou é inválida (401). Inicia sessão novamente.");
        return true;
      }
      if (err?.status === 403) {
        setSecurityNotice(err.message || "Acesso proibido (403): não tens permissão para esta ação.");
        return true;
      }
      return false;
    },
    [persistUser]
  );

  const loadData = useCallback(async (filterValue = "") => {
    setListStatus("loading");
    setListError("");
    try {
      const [itemsData, categoriesData] = await Promise.all([
        api.getItems(filterValue),
        api.getCategories(),
      ]);

      const normalizedItems = Array.isArray(itemsData) ? itemsData : itemsData?.data || [];
      const normalizedCategories = Array.isArray(categoriesData)
        ? categoriesData
        : categoriesData?.data || [];

      setItems(normalizedItems);
      setCategories(normalizedCategories);
      setListStatus(normalizedItems.length === 0 ? "empty" : "success");
    } catch (err) {
      setListError(err.message || "Falha ao carregar dados.");
      setListStatus("error");
    }
  }, []);

  useEffect(() => {
    loadData("");
  }, [loadData]);

  async function handleLogin(credentials) {
    setAuthLoading(true);
    setAuthError("");
    setSecurityNotice("");
    try {
      const data = await api.login(credentials);
      setAuthToken(data.token);
      persistUser(data.user);
      await loadData(searchTerm);
    } catch (err) {
      setAuthError(err.message || "Falha ao iniciar sessão.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRegister(credentials) {
    setAuthLoading(true);
    setAuthError("");
    setSecurityNotice("");
    try {
      await api.register(credentials);
      const loginData = await api.login(credentials);
      setAuthToken(loginData.token);
      persistUser(loginData.user);
      await loadData(searchTerm);
    } catch (err) {
      setAuthError(err.message || "Falha ao registar utilizador.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    setAuthLoading(true);
    setAuthError("");
    setSecurityNotice("");
    try {
      await api.logout();
    } catch {
      // Mesmo que o token já tenha expirado, limpa a sessão local no cliente
    } finally {
      setAuthToken(null);
      persistUser(null);
      setEditingItem(null);
      setAuthLoading(false);
    }
  }

  async function handleSearch(e) {
    e.preventDefault();
    await loadData(searchTerm);
  }

  async function handleClearFilter() {
    setSearchTerm("");
    await loadData("");
  }

  async function handleViewDetails(id) {
    setDetailError("");
    try {
      const detail = await api.getItemById(id);
      setSelectedItem(detail);
    } catch (err) {
      setSelectedItem(null);
      setDetailError(err.message || "Não foi possível obter o detalhe do registo.");
    }
  }

  async function handleSaveItem(payload) {
    setSubmittingItem(true);
    setItemFormError("");
    setSecurityNotice("");
    try {
      if (editingItem) {
        const updated = await api.updateItem(editingItem.id, payload);
        setEditingItem(null);
        if (selectedItem?.id === editingItem.id) {
          setSelectedItem(updated);
        }
      } else {
        await api.createItem(payload);
      }
      await loadData(searchTerm);
    } catch (err) {
      if (!handleAuthFailure(err)) {
        setItemFormError(err.message || "Erro ao guardar item.");
      }
    } finally {
      setSubmittingItem(false);
    }
  }

  async function handleCreateCategory(e) {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError("Indica o nome da categoria.");
      return;
    }

    setSubmittingCategory(true);
    setCategoryError("");
    setSecurityNotice("");
    try {
      await api.createCategory({ name: trimmed });
      setNewCategoryName("");
      await loadData(searchTerm);
    } catch (err) {
      if (!handleAuthFailure(err)) {
        setCategoryError(err.message || "Erro ao criar categoria.");
      }
    } finally {
      setSubmittingCategory(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setSecurityNotice("");
    try {
      await api.deleteItem(deleteTarget.id);
      if (selectedItem?.id === deleteTarget.id) {
        setSelectedItem(null);
      }
      if (editingItem?.id === deleteTarget.id) {
        setEditingItem(null);
      }
      setDeleteTarget(null);
      await loadData(searchTerm);
    } catch (err) {
      if (!handleAuthFailure(err)) {
        setListError(err.message || "Erro ao eliminar registo.");
        setListStatus("error");
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-container">
      <header className="top-bar">
        <div>
          <h1>LEI022 · TP5</h1>
          <p className="subtitle">Segurança Aplicacional: Autenticação JWT, RBAC e Ownership</p>
        </div>
        <nav aria-label="Navegação principal" className="nav-links">
          <a href="#sec-auth">Sessão</a>
          <a href="#sec-items">Itens</a>
          {isAuthenticated && <a href="#sec-form">Formulário</a>}
          {isAdmin && <a href="#sec-categories">Categorias (Admin)</a>}
        </nav>
      </header>

      <div id="sec-auth">
        <AuthPanel
          user={user}
          loading={authLoading}
          error={authError}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onLogout={handleLogout}
        />
      </div>

      {securityNotice && (
        <div className="banner banner-error" role="alert">
          <span>{securityNotice}</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => setSecurityNotice("")}
          >
            Fechar
          </button>
        </div>
      )}

      <main className="grid-layout">
        <section id="sec-items" className="card main-panel" aria-labelledby="items-heading">
          <div className="panel-header">
            <h2 id="items-heading">Coleção de Itens</h2>
            <button type="button" className="btn btn-secondary" onClick={() => loadData(searchTerm)}>
              Atualizar lista
            </button>
          </div>

          <form className="search-bar" onSubmit={handleSearch}>
            <label htmlFor="search-input" className="sr-only">
              Pesquisar item por nome
            </label>
            <input
              id="search-input"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrar por nome (ex.: caneta)..."
            />
            <button type="submit" className="btn btn-primary">
              Pesquisar
            </button>
            {searchTerm && (
              <button type="button" className="btn btn-ghost" onClick={handleClearFilter}>
                Limpar
              </button>
            )}
          </form>

          <StatusBanner
            status={listStatus}
            message={
              listStatus === "empty"
                ? searchTerm
                  ? `Nenhum item encontrado para "${searchTerm}".`
                  : "Ainda não existem itens registados."
                : listError
            }
            onRetry={() => loadData(searchTerm)}
          />

          {listStatus === "success" && (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Nome</th>
                    <th>Categoria</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>#{item.id}</td>
                      <td>{item.name}</td>
                      <td>{item.category?.name || `Categoria #${item.categoryId}`}</td>
                      <td className="actions-cell">
                        <button
                          type="button"
                          className="btn btn-small btn-secondary"
                          onClick={() => handleViewDetails(item.id)}
                        >
                          Detalhe
                        </button>
                        {isAuthenticated && (
                          <>
                            <button
                              type="button"
                              className="btn btn-small btn-secondary"
                              onClick={() => {
                                setEditingItem(item);
                                setItemFormError("");
                              }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn btn-small btn-danger"
                              onClick={() => setDeleteTarget(item)}
                            >
                              Eliminar
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {detailError && (
            <div className="banner banner-error" role="alert">
              {detailError}
            </div>
          )}

          {selectedItem && (
            <div className="detail-box">
              <div className="detail-header">
                <h3>Detalhe do Item #{selectedItem.id}</h3>
                <button
                  type="button"
                  className="btn btn-small btn-ghost"
                  onClick={() => setSelectedItem(null)}
                >
                  Fechar
                </button>
              </div>
              <p><strong>Nome:</strong> {selectedItem.name}</p>
              <p>
                <strong>Categoria:</strong>{" "}
                {selectedItem.category?.name || `ID ${selectedItem.categoryId}`}
              </p>
              {selectedItem.createdAt && (
                <p>
                  <strong>Criado em:</strong>{" "}
                  {new Date(selectedItem.createdAt).toLocaleString("pt-PT")}
                </p>
              )}
            </div>
          )}
        </section>

        <aside className="side-panel">
          {isAuthenticated ? (
            <div id="sec-form">
              <ItemForm
                categories={categories}
                initialItem={editingItem}
                submitting={submittingItem}
                apiError={itemFormError}
                onSubmit={handleSaveItem}
                onCancel={() => {
                  setEditingItem(null);
                  setItemFormError("");
                }}
              />
            </div>
          ) : (
            <div className="card">
              <h3>Gestão de Itens</h3>
              <p className="subtitle">
                Inicia sessão para criar, editar ou eliminar itens. A consulta pública continua disponível.
              </p>
            </div>
          )}

          {isAdmin ? (
            <section id="sec-categories" className="card form-card" aria-labelledby="cat-heading">
              <h3 id="cat-heading">Categorias ({categories.length}) · Admin</h3>
              <form onSubmit={handleCreateCategory} className="stack-sm">
                {categoryError && (
                  <div className="banner banner-error" role="alert">
                    {categoryError}
                  </div>
                )}
                <div className="field">
                  <label htmlFor="category-name">Nova categoria</label>
                  <input
                    id="category-name"
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Ex.: Informática"
                    disabled={submittingCategory}
                  />
                </div>
                <button type="submit" className="btn btn-secondary" disabled={submittingCategory}>
                  {submittingCategory ? "A criar..." : "Adicionar categoria"}
                </button>
              </form>

              <ul className="category-list">
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <span>{cat.name}</span>
                    <small>#{cat.id}</small>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section className="card" aria-label="Categorias">
              <h3>Categorias ({categories.length})</h3>
              <p className="subtitle">
                A criação de categorias é reservada a utilizadores com papel <strong>ADMIN</strong>.
              </p>
              <ul className="category-list">
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <span>{cat.name}</span>
                    <small>#{cat.id}</small>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </main>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirmar eliminação"
        description={
          deleteTarget
            ? `Tens a certeza de que pretendes eliminar o item "${deleteTarget.name}" (#${deleteTarget.id})? Esta ação não pode ser desfeita.`
            : ""
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
