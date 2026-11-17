import { Star } from "lucide-react";

const RatingStars = ({ value = 0, onChange, size = 16, readOnly = true, label }) => {
  const rating = Math.round(Number(value) || 0);
  const text = label || `${rating} de 5 estrellas`;

  return (
    <span
      className="inline-flex items-center gap-0.5"
      role={readOnly ? "img" : "group"}
      aria-label={text}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= rating;
        if (readOnly) {
          return (
            <Star
              key={star}
              size={size}
              aria-hidden="true"
              className={filled ? "text-ate-amber" : "text-ate-text-hint"}
              fill={filled ? "currentColor" : "none"}
            />
          );
        }
        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange?.(star)}
            aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
            aria-pressed={filled}
            className="p-0 bg-transparent border-none cursor-pointer"
          >
            <Star
              size={size}
              aria-hidden="true"
              className={filled ? "text-ate-amber" : "text-ate-text-hint"}
              fill={filled ? "currentColor" : "none"}
            />
          </button>
        );
      })}
    </span>
  );
};

export default RatingStars;
