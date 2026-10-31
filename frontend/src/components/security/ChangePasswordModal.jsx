import { useState } from "react";
import { KeyRound, X } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";
import { PasswordField, primaryBtn, secondaryBtn } from "../ui.jsx";

const ChangePasswordModal = ({ onSubmit, onClose }) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (!currentPassword) {
      setError("Escribe tu contraseña actual");
      return;
    }
    if (newPassword.length < 6) {
      setError("La nueva contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Las contraseñas nuevas no coinciden");
      return;
    }
    if (newPassword === currentPassword) {
      setError("La nueva contraseña debe ser diferente a la actual");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await onSubmit(currentPassword, newPassword);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      label="Cambiar contraseña"
      zIndex={700}
      panelClassName="p-5"
    >
      <form onSubmit={submit} noValidate>
        <div className="flex items-start gap-3 mb-4">
          <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge">
            <KeyRound size={18} className="text-ate-text-primary" />
          </span>
          <div className="flex-1">
            <h2 className="text-ate-md font-bold text-ate-text-primary m-0">Cambiar contraseña</h2>
            <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5">
              Escribe tu contraseña actual y la nueva.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-ate-text-hint bg-transparent border-none cursor-pointer p-1"
          >
            <X size={16} />
          </button>
        </div>

        <PasswordField
          label="Contraseña actual"
          placeholder="Tu contraseña actual"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          autoFocus
          maxLength={128}
        />

        <PasswordField
          label="Nueva contraseña"
          placeholder="Mínimo 6 caracteres"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          maxLength={128}
        />

        <PasswordField
          label="Confirmar nueva contraseña"
          placeholder="Repite la nueva contraseña"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          maxLength={128}
        />

        {error && (
          <p role="alert" className="text-ate-xs text-ate-red m-0 mb-3">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={`${secondaryBtn} flex-1 disabled:opacity-50`}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy}
            className={`${primaryBtn} flex-1`}
          >
            {busy ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </Dialog>
  );
};

export default ChangePasswordModal;
