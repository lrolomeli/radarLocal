import { Star } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const Stars = ({ level }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`Nivel ${level}`}>
    {Array.from({ length: Math.max(1, Math.min(level, 5)) }).map((_, i) => (
      <Star key={i} size={16} className="text-ate-amber fill-ate-amber" />
    ))}
  </span>
);

const levelName = (level) => {
  if (level <= 0) return "Cero Estrellas";
  if (level === 1) return "Una Estrella";
  if (level === 2) return "Dos Estrellas";
  if (level === 3) return "Tres Estrellas";
  if (level === 4) return "Cuatro Estrellas";
  return `${level} Estrellas`;
};

const ReputationLimitModal = ({ open, onClose, reputation, subtotal }) => {
  if (!open) return null;
  const level = reputation?.level ?? 0;
  const limit = reputation?.limit ?? 0;

  return (
    <div className="fixed inset-0 z-[700] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Límite de reputación"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg p-6 pb-8 flex flex-col items-center text-center animate-fade-slide-up"
      >
        <Stars level={level} />
        <h2 className="text-ate-lg font-bold text-ate-text-primary m-0 mt-3">
          {levelName(level)}
        </h2>
        <p className="text-ate-sm text-ate-text-secondary mt-2 mb-4">
          Completa más compras, para que puedas agregar más productos a tu carrito.
        </p>
        <div className="w-full rounded-ate-lg bg-ate-bg-badge border border-ate-border p-4 mb-5 text-ate-xs">
          <div className="flex justify-between">
            <span className="text-ate-text-secondary">Tu subtotal</span>
            <span className="text-ate-text-primary font-semibold">{formatPrice(subtotal)}</span>
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-ate-text-secondary">Límite por pedido</span>
            <span className="text-ate-text-primary font-semibold">{formatPrice(limit)}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold"
        >
          Entendido
        </button>
      </div>
    </div>
  );
};

export default ReputationLimitModal;
