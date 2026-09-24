import { Star } from "lucide-react";

export const levelName = (level) => {
  if (level <= 0) return "Cero Estrellas";
  if (level === 1) return "Una Estrella";
  if (level === 2) return "Dos Estrellas";
  if (level === 3) return "Tres Estrellas";
  if (level === 4) return "Cuatro Estrellas";
  return `${level} Estrellas`;
};

const ReputationStars = ({ level, size = 20, slots = 5, label }) => {
  const filled = Math.max(0, Math.min(level, slots));
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={label || `Nivel ${level} de reputación`}
    >
      {Array.from({ length: slots }).map((_, i) => (
        <Star
          key={i}
          size={size}
          className={i < filled ? "text-ate-amber fill-ate-amber" : "text-ate-text-hint"}
        />
      ))}
    </span>
  );
};

export default ReputationStars;
