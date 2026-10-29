import { Star } from "lucide-react";

const DriverRatingSummary = ({
  average,
  count = 0,
  size = "sm",
  className = "",
}) => {
  const hasRating = count > 0 && average !== null && average !== undefined;
  const value = hasRating ? Number(average) : null;
  const textClass = size === "lg" ? "text-ate-sm" : "text-ate-2xs";

  if (!hasRating) {
    return (
      <span className={`inline-flex items-center gap-1 ${textClass} text-ate-text-hint ${className}`}>
        <Star size={size === "lg" ? 16 : 12} aria-hidden="true" />
        Nuevo
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 ${textClass} text-ate-text-secondary ${className}`}
      aria-label={`Reputación ${value.toFixed(1)} de 5, ${count} calificaciones`}
    >
      <Star size={size === "lg" ? 16 : 12} className="text-ate-amber fill-ate-amber" aria-hidden="true" />
      <span className="font-semibold text-ate-text-primary">{value.toFixed(1)}</span>
      <span>({count})</span>
    </span>
  );
};

export default DriverRatingSummary;
