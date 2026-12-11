import { useState } from "react";

export default function AuthPanel({
  user,
  loading = false,
  error = "",
  onLogin,
  onRegister,
  onLogout,
}) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");

  if (user) {
    return (
      <section className="card auth-card" aria-label="Sessão ativa">
        <div className="auth-active-row">
          <div>
            <strong>Sessão ativa:</strong> {user.email}{" "}
            <span className="role-badge">{user.role}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onLogout}
            disabled={loading}
          >
            {loading ? "A sair..." : "Terminar sessão (Logout)"}
          </button>
        </div>
      </section>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError("Introduz um email válido.");
      return;
    }

    if (!password || password.length < 8) {
      setFormError("A palavra-passe deve ter pelo menos 8 caracteres.");
      return;
    }

    if (mode === "login") {
      await onLogin({ email: cleanEmail, password });
    } else {
      await onRegister({ email: cleanEmail, password });
    }
  }

  return (
    <section className="card auth-card" aria-labelledby="auth-heading">
      <div className="form-header">
        <h2 id="auth-heading">{mode === "login" ? "Iniciar sessão" : "Criar conta"}</h2>
        <div className="auth-switch">
          <button
            type="button"
            className={`btn btn-small ${mode === "login" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => {
              setMode("login");
              setFormError("");
            }}
            disabled={loading}
          >
            Login
          </button>
          <button
            type="button"
            className={`btn btn-small ${mode === "register" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => {
              setMode("register");
              setFormError("");
            }}
            disabled={loading}
          >
            Registo
          </button>
        </div>
      </div>

      {(formError || error) && (
        <div className="banner banner-error" role="alert">
          {formError || error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="utilizador@exemplo.pt"
            disabled={loading}
          />
        </div>

        <div className="field">
          <label htmlFor="auth-password">Palavra-passe</label>
          <input
            id="auth-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            disabled={loading}
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading
            ? "A processar..."
            : mode === "login"
            ? "Entrar"
            : "Registar conta"}
        </button>
      </form>
    </section>
  );
}
