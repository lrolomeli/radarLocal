import { lazy, Suspense, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { superOfficeService } from "../../services/superOfficeService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import EmptyState from "../../ui/EmptyState.jsx";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const emptyDraft = {
  id: null,
  name: "",
  address: "",
  latitude: "",
  longitude: "",
  phone: "",
  hours: "",
  active: true,
};

const inputClass =
  "w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const mapUrl = (office) =>
  office.latitude != null && office.longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${office.latitude},${office.longitude}`
    : null;

const OfficesPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const { data: offices, isLoading } = useQuery({
    queryKey: ["super", "offices"],
    queryFn: () => superOfficeService.list(),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["super", "offices"] });

  const resetDraft = () => setDraft(emptyDraft);

  const submit = async () => {
    if (!draft.name.trim()) return push("El nombre es obligatorio", "error");
    if (!draft.address.trim()) return push("La dirección es obligatoria", "error");
    setSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        address: draft.address.trim(),
        phone: draft.phone.trim(),
        hours: draft.hours.trim(),
        latitude: draft.latitude,
        longitude: draft.longitude,
        active: draft.active,
      };
      if (draft.id) {
        await superOfficeService.update(draft.id, payload);
        push("Oficina actualizada", "success");
      } else {
        await superOfficeService.create(payload);
        push("Oficina creada", "success");
      }
      resetDraft();
      refresh();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (office) => {
    try {
      await superOfficeService.update(office.id, { active: !office.active });
      refresh();
      push(office.active ? "Oficina desactivada" : "Oficina activada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const remove = async () => {
    const office = toDelete;
    if (!office) return;
    setToDelete(null);
    try {
      await superOfficeService.remove(office.id);
      if (draft.id === office.id) resetDraft();
      refresh();
      push("Oficina eliminada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const edit = (office) =>
    setDraft({
      id: office.id,
      name: office.name,
      address: office.address,
      latitude: office.latitude ?? "",
      longitude: office.longitude ?? "",
      phone: office.phone || "",
      hours: office.hours || "",
      active: office.active,
    });

  return (
    <div className="pb-10 lg:grid lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-4 lg:items-start">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4 lg:mb-0">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
            {draft.id ? "Editar oficina" : "Nueva oficina"}
          </h2>
          {draft.id && (
            <button
              type="button"
              onClick={resetDraft}
              className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-secondary bg-transparent border-none cursor-pointer"
            >
              <X size={12} /> Cancelar
            </button>
          )}
        </div>

        <label className="block mb-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Nombre
          </span>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Ej. Oficina Centro"
            className={inputClass}
          />
        </label>

        <label className="block mb-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Dirección
          </span>
          <input
            type="text"
            value={draft.address}
            onChange={(e) => setDraft((prev) => ({ ...prev, address: e.target.value }))}
            placeholder="Calle, número, colonia"
            className={inputClass}
          />
        </label>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Teléfono
            </span>
            <input
              type="tel"
              value={draft.phone}
              onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))}
              placeholder="Opcional"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Horario
            </span>
            <input
              type="text"
              value={draft.hours}
              onChange={(e) => setDraft((prev) => ({ ...prev, hours: e.target.value }))}
              placeholder="Lun–Vie 9:00–18:00"
              className={inputClass}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Latitud
            </span>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              value={draft.latitude}
              onChange={(e) => setDraft((prev) => ({ ...prev, latitude: e.target.value }))}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Longitud
            </span>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              value={draft.longitude}
              onChange={(e) => setDraft((prev) => ({ ...prev, longitude: e.target.value }))}
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex items-center justify-between mb-3">
          <span className="text-ate-xs font-medium text-ate-text-secondary">Activa</span>
          <Toggle
            active={draft.active}
            onToggle={(value) => setDraft((prev) => ({ ...prev, active: value }))}
            label="Oficina activa"
          />
        </div>

        <Suspense
          fallback={
            <div className="h-[300px] rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
          }
        >
          <MapSection
            values={draft}
            onChange={(key, value) => setDraft((prev) => ({ ...prev, [key]: value }))}
          />
        </Suspense>

        <button
          type="button"
          onClick={submit}
          disabled={saving || !draft.name.trim() || !draft.address.trim()}
          className="w-full mt-4 ue-touch-target inline-flex items-center justify-center gap-1.5 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
        >
          <Plus size={14} /> {saving ? "Guardando…" : draft.id ? "Guardar cambios" : "Crear oficina"}
        </button>
      </section>

      <section>
        {isLoading ? (
          <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
        ) : !offices?.length ? (
          <EmptyState
            icon={Store}
            title="Aún no hay oficinas."
            description="Crea la primera oficina con el formulario."
          />
        ) : (
          <ul className="list-none p-0 m-0 grid gap-3 xl:grid-cols-2">
            {offices.map((office) => {
              const url = mapUrl(office);
              return (
                <li
                  key={office.id}
                  className={`rounded-ate-lg bg-ate-bg-card border p-4 ${
                    office.active ? "border-ate-border" : "border-ate-border opacity-70"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-ate-sm font-semibold text-ate-text-primary truncate">
                          {office.name}
                        </span>
                        <span
                          className={`text-ate-2xs font-semibold rounded-ate-pill px-2 py-0.5 border ${
                            office.active
                              ? "text-ate-green border-ate-green/40"
                              : "text-ate-text-hint border-ate-border"
                          }`}
                        >
                          {office.active ? "Activa" : "Inactiva"}
                        </span>
                      </div>
                      <p className="text-ate-xs text-ate-text-secondary m-0 mt-1 flex items-start gap-1">
                        <MapPin size={13} className="mt-0.5 shrink-0" />
                        {office.address}
                      </p>
                      {office.phone && (
                        <p className="text-ate-2xs text-ate-text-hint m-0 mt-1 flex items-center gap-1">
                          <Phone size={12} /> {office.phone}
                        </p>
                      )}
                      {office.hours && (
                        <p className="text-ate-2xs text-ate-text-hint m-0 mt-1 flex items-center gap-1">
                          <Clock size={12} /> {office.hours}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-ate-xs font-semibold text-ate-text-link no-underline"
                      >
                        Ver mapa
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => edit(office)}
                      className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-secondary bg-transparent border-none cursor-pointer p-0"
                    >
                      <Pencil size={13} /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(office)}
                      className="text-ate-xs font-semibold text-ate-text-secondary bg-transparent border-none cursor-pointer p-0"
                    >
                      {office.active ? "Desactivar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(office)}
                      className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-red bg-transparent border-none cursor-pointer p-0"
                    >
                      <Trash2 size={13} /> Eliminar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar oficina"
        message={`¿Eliminar "${toDelete?.name}"? Dejará de aparecer para los repartidores.`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
};

export default OfficesPage;
