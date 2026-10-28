import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Pencil, X, Ticket } from "lucide-react";
import { superCouponService } from "../../services/superCouponService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import EmptyState from "../../ui/EmptyState.jsx";

const inputClass =
  "w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const emptyDraft = { id: null, code: "", description: "", business_id: "", expires_at: "", active: true };

const systemKindLabel = (kind) => {
  if (kind === "welcome") return "Bienvenida";
  if (kind === "loyalty") return "Lealtad";
  return "Automático";
};

const formatDate = (value) => {
  if (!value) return "Sin vencimiento";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(value));
};

const toDateInput = (value) => (value ? String(value).slice(0, 10) : "");

const SuperCouponsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);

  const { data: coupons, isLoading } = useQuery({
    queryKey: ["super", "coupons"],
    queryFn: () => superCouponService.list(),
  });

  const { data: businesses } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["super", "coupons"] });

  const resetDraft = () => setDraft(emptyDraft);

  const submit = async () => {
    if (!draft.code.trim()) return push("El código es requerido", "error");
    setSaving(true);
    try {
      const payload = {
        code: draft.code.trim(),
        description: draft.description.trim(),
        business_id: draft.business_id ? Number(draft.business_id) : null,
        expires_at: draft.expires_at || null,
        active: draft.active,
      };
      if (draft.id) {
        await superCouponService.update(draft.id, payload);
        push("Cupón actualizado", "success");
      } else {
        await superCouponService.create(payload);
        push("Cupón creado", "success");
      }
      resetDraft();
      refresh();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (coupon) => {
    try {
      await superCouponService.update(coupon.id, { active: !coupon.active });
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const remove = async (coupon) => {
    if (!window.confirm(`¿Eliminar el cupón "${coupon.code}"?`)) return;
    try {
      await superCouponService.remove(coupon.id);
      if (draft.id === coupon.id) resetDraft();
      refresh();
      push("Cupón eliminado", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const edit = (coupon) =>
    setDraft({
      id: coupon.id,
      code: coupon.code,
      description: coupon.description || "",
      business_id: coupon.business_id ? String(coupon.business_id) : "",
      expires_at: toDateInput(coupon.expires_at),
      active: coupon.active,
    });

  return (
    <div className="pb-20 lg:pb-10 space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start lg:space-y-0">
      <p className="text-ate-xs text-ate-text-secondary m-0 lg:col-span-2">
        Los cupones otorgan <strong>envío gratis</strong> (los de bienvenida también la comisión). El
        usuario los canjea o recibe automáticamente y elige cuál aplicar al confirmar su pedido. Los
        cupones <strong>automáticos</strong> no se editan ni se eliminan: solo se activan o desactivan.
      </p>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
            {draft.id ? "Editar cupón" : "Nuevo cupón"}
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
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Código</span>
          <input
            type="text"
            value={draft.code}
            onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value.toUpperCase() }))}
            placeholder="AYT-BIENVENIDA"
            className={inputClass}
          />
        </label>

        <label className="block mb-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Descripción
          </span>
          <input
            type="text"
            value={draft.description}
            onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            placeholder="Envío gratis de bienvenida"
            className={inputClass}
          />
        </label>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Negocio</span>
            <select
              value={draft.business_id}
              onChange={(e) => setDraft((d) => ({ ...d, business_id: e.target.value }))}
              className={inputClass}
            >
              <option value="">Todos (global)</option>
              {businesses?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Expira
            </span>
            <input
              type="date"
              value={draft.expires_at}
              onChange={(e) => setDraft((d) => ({ ...d, expires_at: e.target.value }))}
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex items-center justify-between mb-3">
          <span className="text-ate-xs font-medium text-ate-text-secondary">Activo</span>
          <Toggle
            active={draft.active}
            onToggle={(value) => setDraft((d) => ({ ...d, active: value }))}
            label="Cupón activo"
          />
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={saving || !draft.code.trim()}
          className="w-full ue-touch-target inline-flex items-center justify-center gap-1.5 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
        >
          <Plus size={14} /> {saving ? "Guardando…" : draft.id ? "Guardar cambios" : "Crear cupón"}
        </button>
      </section>

      {isLoading ? (
        <div className="h-32 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      ) : !coupons?.length ? (
        <EmptyState
          icon={Ticket}
          title="Aún no hay cupones."
          description="Crea el primero con el formulario de arriba."
        />
      ) : (
        <ul className="list-none p-0 m-0 space-y-2">
          {coupons.map((coupon) => (
            <li
              key={coupon.id}
              className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 flex items-center gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-ate-sm font-semibold ${
                      coupon.active ? "text-ate-text-primary" : "text-ate-text-hint line-through"
                    }`}
                  >
                    {coupon.code}
                  </span>
                  {coupon.system_kind && (
                    <span className="rounded-ate-pill bg-ate-bg-badge px-2 py-0.5 text-ate-2xs font-semibold text-ate-text-secondary">
                      {systemKindLabel(coupon.system_kind)}
                    </span>
                  )}
                  <span className="text-ate-2xs text-ate-text-hint">
                    {coupon.redemptions} canje(s)
                  </span>
                </div>
                <span className="block text-ate-2xs text-ate-text-secondary truncate">
                  {coupon.description || "Envío gratis"}
                </span>
                <span className="block text-ate-2xs text-ate-text-hint">
                  {coupon.covers_service ? "Envío y servicio" : "Envío"} ·{" "}
                  {coupon.business_name ? `Solo en ${coupon.business_name}` : "Global"} ·{" "}
                  {formatDate(coupon.expires_at)}
                </span>
              </div>
              <Toggle
                active={coupon.active}
                onToggle={() => toggleActive(coupon)}
                label={`Activar ${coupon.code}`}
              />
              {!coupon.system_kind && (
                <>
                  <button
                    type="button"
                    onClick={() => edit(coupon)}
                    aria-label={`Editar ${coupon.code}`}
                    className="text-ate-text-secondary bg-transparent border-none cursor-pointer p-1"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(coupon)}
                    aria-label={`Eliminar ${coupon.code}`}
                    className="text-ate-red bg-transparent border-none cursor-pointer p-1"
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SuperCouponsPage;
