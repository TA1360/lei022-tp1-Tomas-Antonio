export default function StatusBanner({ status, message, onRetry }) {
  if (status === "loading") {
    return (
      <div className="banner banner-loading" role="status" aria-live="polite">
        A carregar dados da API...
      </div>
    );
  }

  if (status === "empty") {
    return (
      <div className="banner banner-empty" role="status">
        {message || "Não existem registos para apresentar."}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="banner banner-error" role="alert">
        <span>{message || "Ocorreu um erro ao comunicar com o servidor."}</span>
        {onRetry && (
          <button type="button" className="btn btn-secondary" onClick={onRetry}>
            Tentar novamente
          </button>
        )}
      </div>
    );
  }

  return null;
}