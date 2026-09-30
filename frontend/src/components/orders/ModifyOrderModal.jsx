import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, MapPin, ChevronRight } from "lucide-react";
import { orderService } from "../../services/orderService.js";
import { storefrontService } from "../../services/storefrontService.js";
import { useAddresses } from "../../hooks/useAddressGate.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import QuantityEditor from "../../ui/QuantityEditor.jsx";
import { formatPrice, findUnit } from "../../utils/units.js";
import { formatAddress } from "../../utils/addressFields.js";
import AddressWizard from "../address/AddressWizard.jsx";
import AddressPickerModal from "../address/AddressPickerModal.jsx";

const ModifyOrderModal = ({ order, onClose, onSaved }) => {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const { data: addresses } = useAddresses();
  const { data: storefront } = useQuery({
    queryKey: ["storefront", "business", order.business_slug],
    queryFn: () => storefrontService.business(order.business_slug),
    enabled: Boolean(order.business_slug),
  });

  const [items, setItems] = useState(() =>
    (order.items || []).map((item) => ({
      product_id: item.product_id,
      name: item.name,
      price: Number(item.price),
      unit_key: item.unit_key,
      quantity: Number(item.quantity),
      note: item.note || "",
      variant_label: item.variant_label || "",
    }))
  );
  const [addressId, setAddressId] = useState(order.address_id);
  const [showPicker, setShowPicker] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [saving, setSaving] = useState(false);

  const units = storefront?.units || [];
  const selectedAddress = addresses?.find((a) => a.id === addressId) || null;

  const setQuantity = (index, quantity) =>
    setItems((prev) => prev.map((i, idx) => (idx === index ? { ...i, quantity } : i)));
  const setNote = (index, note) =>
    setItems((prev) => prev.map((i, idx) => (idx === index ? { ...i, note } : i)));
  const remove = (index) => setItems((prev) => prev.filter((_, idx) => idx !== index));

  const subtotal = Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100;

  const save = async () => {
    if (!items.length) return push("Tu pedido necesita al menos un producto", "error");
    setSaving(true);
    try {
      const updated = await orderService.modify(order.id, {
        address_id: addressId,
        items: items.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          note: i.note,
          ...(i.variant_label ? { variant_label: i.variant_label } : {}),
        })),
      });
      push(`Pedido actualizado · ${formatPrice(updated.total)}`, "success");
      onSaved?.(updated);
      onClose();
    } catch (err) {
      push(err.message, "error", 6000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[650] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Modificar pedido"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] flex flex-col"
      >
        <div className="p-4 border-b border-ate-border">
          <h2 className="text-ate-base font-bold text-ate-text-primary m-0">Modificar pedido</h2>
          <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5">
            {order.order_number} · el envío se recalcula al guardar
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <ul className="list-none p-0 m-0 space-y-3">
            {items.map((item, index) => (
              <li key={index} className="rounded-ate-lg border border-ate-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-ate-sm font-semibold text-ate-text-primary">
                      {item.name}
                    </span>
                    {item.variant_label && (
                      <span className="block text-ate-2xs text-ate-text-hint">
                        {item.variant_label}
                      </span>
                    )}
                    <span className="block text-ate-2xs text-ate-text-hint">
                      {formatPrice(item.price)} por{" "}
                      {findUnit(item.unit_key, units).short_label || item.unit_key}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Quitar ${item.name}`}
                    className="text-ate-red bg-transparent border-none cursor-pointer p-1"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 mt-2">
                  <QuantityEditor
                    value={item.quantity}
                    unit={findUnit(item.unit_key, units)}
                    onChange={(value) => setQuantity(index, value)}
                    min={0}
                  />
                  <span className="text-ate-sm font-bold text-ate-text-primary">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
                <input
                  className="mt-2 w-full h-10 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-xs text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
                  placeholder="Nota (ej. maduras, sin bolsa…)"
                  value={item.note}
                  maxLength={300}
                  onChange={(e) => setNote(index, e.target.value)}
                />
              </li>
            ))}
          </ul>

          {!items.length && (
            <p className="text-ate-sm text-ate-text-hint text-center py-6">
              Quitaste todos los productos. Puedes cancelar el pedido en su lugar.
            </p>
          )}

          <section className="mt-4">
            <h3 className="text-ate-xs font-semibold text-ate-text-secondary mb-2">
              Dirección de entrega
            </h3>
            <button
              type="button"
              onClick={() => setShowPicker(true)}
              className="w-full text-left rounded-ate-lg border border-ate-border bg-ate-bg-card p-3 flex gap-3 items-center"
            >
              <MapPin
                size={16}
                className={`shrink-0 ${
                  selectedAddress
                    ? selectedAddress.latitude && selectedAddress.longitude
                      ? "text-ate-green"
                      : "text-ate-amber"
                    : "text-ate-text-hint"
                }`}
              />
              <span className="flex-1 min-w-0">
                {selectedAddress ? (
                  <>
                    <span className="block text-ate-xs font-semibold text-ate-text-primary">
                      {selectedAddress.label || "Dirección"}
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint">
                      {formatAddress(selectedAddress)}
                    </span>
                  </>
                ) : (
                  <span className="block text-ate-xs font-semibold text-ate-text-link">
                    Agregar dirección de entrega
                  </span>
                )}
              </span>
              <ChevronRight size={16} className="shrink-0 text-ate-text-hint" />
            </button>
          </section>
        </div>

        <div className="p-4 border-t border-ate-border">
          <div className="flex justify-between text-ate-sm mb-3">
            <span className="text-ate-text-secondary">Productos</span>
            <span className="font-bold text-ate-text-primary">{formatPrice(subtotal)}</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving || !items.length}
              className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </div>
      </div>

      <AddressPickerModal
        open={showPicker}
        addresses={addresses}
        selectedId={addressId}
        onSelect={(id) => {
          setAddressId(id);
          setShowPicker(false);
        }}
        onAddNew={() => {
          setShowPicker(false);
          setShowWizard(true);
        }}
        onClose={() => setShowPicker(false)}
      />

      {showWizard && (
        <AddressWizard
          open={showWizard}
          address={null}
          onClose={() => setShowWizard(false)}
          onSaved={(saved) => {
            queryClient.invalidateQueries({ queryKey: ["addresses"] });
            setShowWizard(false);
            setAddressId(saved?.id ?? addressId);
          }}
        />
      )}
    </div>
  );
};

export default ModifyOrderModal;
