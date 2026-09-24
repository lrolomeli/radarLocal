import { Star } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const STAR_SLOTS = 5;

const Stars = ({ level }) => {
  const filled = Math.max(0, Math.min(level, STAR_SLOTS));
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Nivel ${level} de reputación`}>
      {Array.from({ length: STAR_SLOTS }).map((_, i) => (
        <Star
          key={i}
          size={20}
          className={i < filled ? "text-ate-amber fill-ate-amber" : "text-ate-text-hint"}
        />
      ))}
    </span>
  );
};

const levelName = (level) => {
  if (level <= 0) return "Cero Estrellas";
  if (level === 1) return "Una Estrella";
  if (level === 2) return "Dos Estrellas";
  if (level === 3) return "Tres Estrellas";
  if (level === 4) return "Cuatro Estrellas";
  return `${level} Estrellas`;
};

const ReputationLimitModal = ({ open, onClose, reputation }) => {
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
        <p className="text-ate-sm text-ate-text-secondary mt-2 mb-1">
          Para que puedas hacer compras de mayor valor en ciertos negocios, necesitas subir tu nivel
          de reputación, completando compras de menor precio de acuerdo a tu límite actual.
        </p>
        <p className="text-ate-2xs text-ate-text-hint mt-0 mb-4">
          Cada estrella aumenta tu límite de compra.
        </p>
        <div className="w-full rounded-ate-lg bg-ate-amber-bg border border-ate-border p-4 mb-5 flex items-center justify-between">
          <span className="text-ate-xs font-semibold text-ate-text-secondary">Límite actual</span>
          <span className="inline-flex items-center gap-1 text-ate-base font-bold text-ate-text-primary">
            <Star size={14} className="text-ate-amber fill-ate-amber" />
            {formatPrice(limit)}
          </span>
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
