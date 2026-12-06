import { useEffect, useState } from "react";

export default function ItemForm({
  categories = [],
  initialItem = null,
  submitting = false,
  apiError = "",
  onSubmit,
  onCancel,
}) {
  const isEditing = Boolean(initialItem);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (initialItem) {
      setName(initialItem.name || "");
      setCategoryId(
        initialItem.categoryId !== undefined && initialItem.categoryId !== null
          ? String(initialItem.categoryId)
          : categories[0]?.id
          ? String(categories[0].id)
          : ""
      );
    } else {
      setName("");
      setCategoryId(categories[0]?.id ? String(categories[0].id) : "");
    }
    setFieldErrors({});
  }, [initialItem, categories]);

  function validate() {
    const errors = {};
    const trimmedName = name.trim();

    if (!trimmedName) {
      errors.name = "O nome do item é obrigatório.";
    } else if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.name = "O nome deve ter entre 2 e 100 caracteres.";
    }

    if (!categoryId || Number.isNaN(Number(categoryId)) || Number(categoryId) <= 0) {
      errors.categoryId = "Seleciona uma categoria válida.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    await onSubmit({
      name: name.trim(),
      categoryId: Number(categoryId),
    });
  }

  return (
    <form className="card form-card" onSubmit={handleSubmit} noValidate>
      <div className="form-header">
        <h3>{isEditing ? `Editar Item #${initialItem.id}` : "Novo Item"}</h3>
        {isEditing && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
            Cancelar edição
          </button>
        )}
      </div>

      {isEditing && (
        <div className="meta-readonly">
          <span><strong>ID:</strong> {initialItem.id} (não editável)</span>
          {initialItem.createdAt && (
            <span><strong>Criado em:</strong> {new Date(initialItem.createdAt).toLocaleString("pt-PT")}</span>
          )}
        </div>
      )}

      {apiError && (
        <div className="banner banner-error" role="alert">
          {apiError}
        </div>
      )}

      <div className="field">
        <label htmlFor="item-name">Nome do item</label>
        <input
          id="item-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Caderno A4"
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.name)}
        />
        {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
      </div>

      <div className="field">
        <label htmlFor="item-category">Categoria</label>
        <select
          id="item-category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          disabled={submitting || categories.length === 0}
          aria-invalid={Boolean(fieldErrors.categoryId)}
        >
          <option value="">Selecionar categoria...</option>
          {categories.map((cat) => (
            <option key={cat.id} value={String(cat.id)}>
              {cat.name} (#{cat.id})
            </option>
          ))}
        </select>
        {fieldErrors.categoryId && (
          <span className="field-error">{fieldErrors.categoryId}</span>
        )}
      </div>

      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting
          ? isEditing
            ? "A guardar alterações..."
            : "A criar item..."
          : isEditing
          ? "Guardar alterações"
          : "Criar item"}
      </button>
    </form>
  );
}