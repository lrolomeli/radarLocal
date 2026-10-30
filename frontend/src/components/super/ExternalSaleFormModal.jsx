import { useEffect, useState } from "react";
import Dialog from "../../ui/Dialog.jsx";
import TextField, { getInputClasses } from "../../ui/TextField.jsx";
import { formatPrice } from "../../utils/units.js";
import { superExternalSalesService } from "../../services/superAnalyticsService.js";

const CHANNELS = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Teléfono" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "other", label: "Otro" },
];

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
};

const emptyDraft = () => ({
  sale_date: today(),
  business_id: "",
  channel: "whatsapp",
  amount: "",
  cost: "",
  items_count: "",
  customer_name: "",
  customer_phone: "",
  description: "",
  notes: "",
  reference: "",
});

const fromSale = (sale) => ({
  sale_date: sale.sale_date ? String(sale.sale_date).slice(0, 10) : today(),
  business_id: sale.business_id ? String(sale.business_id) : "",
  channel: sale.channel || "whatsapp",
  amount: sale.amount ?? "",
  cost: sale.cost ?? "",
  items_count: sale.items_count ?? "",
  customer_name: sale.customer_name || "",
  customer_phone: sale.customer_phone || "",
  description: sale.description || "",
  notes: sale.notes || "",
  reference: sale.reference || "",
});

const selectClass = getInputClasses({ variant: "sm" });

const ExternalSaleFormModal = ({ open, sale, businesses = [], onClose, onSaved }) => {
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setDraft(sale ? fromSale(sale) : emptyDraft());
    setError("");
  }, [open, sale]);

  const set = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }));

  const amount = Number(draft.amount) || 0;
  const cost = Number(draft.cost) || 0;
  const margin = amount - cost;

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        sale_date: draft.sale_date,
        business_id: draft.business_id ? Number(draft.business_id) : null,
        channel: draft.channel,
        amount: Number(draft.amount),
        cost: Number(draft.cost) || 0,
        items_count: draft.items_count === "" ? null : Number(draft.items_count),
        customer_name: draft.customer_name.trim(),
        customer_phone: draft.customer_phone.trim(),
        description: draft.description.trim(),
        notes: draft.notes.trim(),
        reference: draft.reference.trim(),
      };
      if (sale?.id) {
        await superExternalSalesService.update(sale.id, payload);
      } else {
        await superExternalSalesService.create(payload);
      }
      onSaved?.();
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} label={sale ? "Editar venta externa" : "Registrar venta externa"} panelClassName="p-5">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div>
          <h2 className="text-ate-base font-bold text-ate-text-primary m-0">
            {sale ? "Editar venta externa" : "Registrar venta externa"}
          </h2>
          <p className="text-ate-2xs text-ate-text-secondary m-0 mt-1">
            Ventas por WhatsApp u otro canal fuera de la app. No generan comisión de plataforma.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <TextField
            label="Fecha"
            type="date"
            required
            value={draft.sale_date}
            onChange={set("sale_date")}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="external-channel" className="text-ate-xs font-semibold text-ate-text-secondary">
              Canal
            </label>
            <select id="external-channel" value={draft.channel} onChange={set("channel")} className={selectClass}>
              {CHANNELS.map((channel) => (
                <option key={channel.value} value={channel.value}>
                  {channel.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="external-business" className="text-ate-xs font-semibold text-ate-text-secondary">
            Negocio (opcional)
          </label>
          <select
            id="external-business"
            value={draft.business_id}
            onChange={set("business_id")}
            className={selectClass}
          >
            <option value="">Sin negocio asociado</option>
            {businesses.map((business) => (
              <option key={business.id} value={business.id}>
                {business.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <TextField
            label="Monto"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={draft.amount}
            onChange={set("amount")}
            placeholder="0.00"
          />
          <TextField
            label="Costo de venta"
            type="number"
            min="0"
            step="0.01"
            value={draft.cost}
            onChange={set("cost")}
            placeholder="0.00"
          />
        </div>

        <p className="text-ate-2xs text-ate-text-secondary m-0">
          Margen bruto:{" "}
          <strong className={margin < 0 ? "text-ate-red" : "text-ate-green"}>
            {formatPrice(margin)}
          </strong>
        </p>

        <div className="grid grid-cols-2 gap-2">
          <TextField
            label="Cliente (opcional)"
            value={draft.customer_name}
            onChange={set("customer_name")}
            maxLength={120}
          />
          <TextField
            label="Teléfono (opcional)"
            value={draft.customer_phone}
            onChange={set("customer_phone")}
            maxLength={30}
          />
        </div>

        <TextField
          label="Descripción (opcional)"
          value={draft.description}
          onChange={set("description")}
          maxLength={1000}
        />

        <div className="grid grid-cols-2 gap-2">
          <TextField
            label="Artículos (opcional)"
            type="number"
            min="0"
            step="1"
            value={draft.items_count}
            onChange={set("items_count")}
          />
          <TextField
            label="Referencia (opcional)"
            value={draft.reference}
            onChange={set("reference")}
            maxLength={120}
          />
        </div>

        <TextField
          label="Notas (opcional)"
          multiline
          rows={2}
          value={draft.notes}
          onChange={set("notes")}
          maxLength={1000}
        />

        {error && <p className="text-ate-xs text-ate-red m-0">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold disabled:opacity-50"
          >
            {saving ? "Guardando…" : sale ? "Guardar cambios" : "Registrar venta"}
          </button>
        </div>
      </form>
    </Dialog>
  );
};

export { ExternalSaleFormModal };
export default ExternalSaleFormModal;
