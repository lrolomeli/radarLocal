import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, MapPin, Plus, Pencil, Trash2, Check } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAddresses } from "../hooks/useAddressGate.js";
import { addressService } from "../services/addressService.js";
import { useToast } from "../contexts/ToastContext.jsx";
import AddressWizard from "../components/address/AddressWizard.jsx";
import ConfirmDialog from "../ui/ConfirmDialog.jsx";

const formatAddress = (a) =>
  [a.street, a.ext_num, a.colonia, a.city, a.zip].filter(Boolean).join(", ");

const AddressesPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const { data: addresses, isLoading } = useAddresses();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["addresses"] });

  const openNew = () => {
    setEditing(null);
    setWizardOpen(true);
  };

  const openEdit = (address) => {
    setEditing(address);
    setWizardOpen(true);
  };

  const handleSaved = () => {
    setWizardOpen(false);
    setEditing(null);
    refresh();
    push("Dirección guardada", "success");
  };

  const handleSetActive = async (id) => {
    try {
      await addressService.setActive(id);
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const handleDelete = async () => {
    const id = toDelete?.id;
    setToDelete(null);
    try {
      await addressService.remove(id);
      refresh();
      push("Dirección eliminada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <main className="min-h-screen bg-ate-bg-page px-5 pt-6 pb-24 animate-fade-slide-up">
      <header className="flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={() => navigate("/cuenta")}
          aria-label="Regresar"
          className="ue-touch-target grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
        >
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-ate-xl font-bold text-ate-text-primary">Mis direcciones</h1>
      </header>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : addresses?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {addresses.map((a) => (
            <li
              key={a.id}
              className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 flex gap-3"
            >
              <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-primary">
                <MapPin size={18} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-ate-sm font-semibold text-ate-text-primary truncate">
                    {a.label || "Dirección"}
                  </span>
                  {a.is_active && (
                    <span className="text-ate-2xs font-semibold text-ate-green border border-ate-green/40 rounded-ate-pill px-2 py-0.5">
                      Activa
                    </span>
                  )}
                </div>
                <p className="text-ate-xs text-ate-text-secondary m-0 mt-1 break-words">
                  {formatAddress(a)}
                </p>
                <div className="flex flex-wrap gap-3 mt-3">
                  {!a.is_active && (
                    <button
                      type="button"
                      onClick={() => handleSetActive(a.id)}
                      className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0"
                    >
                      <Check size={14} /> Usar esta
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(a)}
                    className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-secondary bg-transparent border-none cursor-pointer p-0"
                  >
                    <Pencil size={14} /> Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(a)}
                    className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-red bg-transparent border-none cursor-pointer p-0"
                  >
                    <Trash2 size={14} /> Eliminar
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <MapPin className="mx-auto mb-2 text-ate-text-hint" size={28} />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            Aún no tienes direcciones guardadas.
          </p>
          <p className="text-ate-xs text-ate-text-hint mt-1 mb-0">
            Agrega una para poder pedir a domicilio.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={openNew}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] max-w-[440px] ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold grid place-items-center shadow-ate-modal"
      >
        <span className="inline-flex items-center gap-2">
          <Plus size={18} /> Agregar dirección
        </span>
      </button>

      <AddressWizard
        open={wizardOpen}
        address={editing}
        onClose={() => {
          setWizardOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar dirección"
        message="¿Eliminar esta dirección?"
        confirmLabel="Eliminar"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </main>
  );
};

export default AddressesPage;