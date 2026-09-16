const ConfirmDialog = ({ open, title, message, confirmLabel = "Confirmar", cancelLabel = "Cancelar", onConfirm, onCancel, destructive = false }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center px-6">
      <div className="absolute inset-0 bg-black/45" onClick={onCancel} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-sm bg-ate-bg-card rounded-ate-lg p-5 shadow-ate-modal animate-fade-slide-up"
      >
        <h2 className="text-ate-md font-bold text-ate-text-primary m-0 mb-2">{title}</h2>
        {message && <p className="text-ate-sm text-ate-text-secondary m-0 mb-5">{message}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 ue-touch-target rounded-ate-lg text-white text-ate-sm font-semibold ${
              destructive ? "bg-ate-red" : "bg-ate-black"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;