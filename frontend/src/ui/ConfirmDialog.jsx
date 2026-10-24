import Dialog from "./Dialog.jsx";

const ConfirmDialog = ({ open, title, message, confirmLabel = "Confirmar", cancelLabel = "Cancelar", onConfirm, onCancel, destructive = false }) => (
  <Dialog open={open} onClose={onCancel} label={title} zIndex={700} panelClassName="p-5">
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
          destructive ? "bg-ate-red" : "bg-ate-ink"
        }`}
      >
        {confirmLabel}
      </button>
    </div>
  </Dialog>
);

export default ConfirmDialog;
