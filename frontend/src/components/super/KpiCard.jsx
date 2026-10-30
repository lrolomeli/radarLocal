import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const toneClasses = {
  default: "bg-ate-bg-badge text-ate-text-secondary",
  amber: "bg-ate-amber-bg text-ate-amber",
  green: "bg-ate-bg-badge text-ate-green",
};

const KpiCard = ({
  icon: Icon,
  label,
  value,
  hint,
  growth,
  tone = "default",
  money = false,
  className = "",
}) => {
  const display = money ? formatPrice(value) : value;
  const hasGrowth = growth !== undefined && growth !== null && Number.isFinite(Number(growth));
  const positive = Number(growth) >= 0;

  return (
    <div className={`rounded-ate-lg bg-ate-bg-card border border-ate-border p-3.5 ${className}`}>
      <div className="flex items-center gap-2">
        {Icon && (
          <span className={`grid place-items-center w-8 h-8 rounded-full ${toneClasses[tone] || toneClasses.default}`}>
            <Icon size={16} />
          </span>
        )}
        <span className="text-ate-2xs font-semibold text-ate-text-secondary">{label}</span>
      </div>
      <p className="text-ate-2xl font-bold text-ate-text-primary m-0 mt-2">{display}</p>
      <div className="flex flex-wrap items-center gap-2 mt-0.5">
        {hint && <p className="text-ate-2xs text-ate-text-hint m-0">{hint}</p>}
        {hasGrowth && (
          <span
            className={`inline-flex items-center gap-0.5 text-ate-2xs font-semibold ${
              positive ? "text-ate-green" : "text-ate-red"
            }`}
          >
            {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {Math.abs(Number(growth)).toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
};

export { KpiCard };
export default KpiCard;
