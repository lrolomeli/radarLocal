import { Link } from "react-router-dom";
import { AlertTriangle, Info, TrendingDown, TrendingUp } from "lucide-react";

const STYLES = {
  critical: {
    icon: AlertTriangle,
    wrapper: "border-ate-border bg-ate-bg-card",
    iconClass: "text-ate-red",
    badge: "text-ate-red",
    label: "Crítico",
  },
  warning: {
    icon: TrendingDown,
    wrapper: "border-ate-border bg-ate-bg-card",
    iconClass: "text-ate-amber",
    badge: "text-ate-amber",
    label: "Atención",
  },
  positive: {
    icon: TrendingUp,
    wrapper: "border-ate-border bg-ate-bg-card",
    iconClass: "text-ate-green",
    badge: "text-ate-green",
    label: "Positivo",
  },
  neutral: {
    icon: Info,
    wrapper: "border-ate-border bg-ate-bg-card",
    iconClass: "text-ate-text-secondary",
    badge: "text-ate-text-secondary",
    label: "Dato",
  },
};

const InsightCard = ({ insight }) => {
  const style = STYLES[insight.severity] || STYLES.neutral;
  const Icon = style.icon;

  return (
    <article className={`rounded-ate-lg border p-3.5 ${style.wrapper}`}>
      <div className="flex items-start gap-2.5">
        <Icon size={16} className={`${style.iconClass} shrink-0 mt-0.5`} />
        <div className="min-w-0 flex-1">
          <p className={`text-ate-3xs font-bold uppercase tracking-wide m-0 ${style.badge}`}>
            {style.label}
          </p>
          <h3 className="text-ate-xs font-bold text-ate-text-primary m-0 mt-0.5">
            {insight.title}
          </h3>
          <p className="text-ate-2xs text-ate-text-secondary m-0 mt-1 leading-relaxed">
            {insight.detail}
          </p>
          {insight.action?.to && (
            <Link
              to={insight.action.to}
              className="inline-block mt-2 text-ate-2xs font-semibold text-ate-text-link no-underline"
            >
              {insight.action.label} →
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};

export { InsightCard };
export default InsightCard;
