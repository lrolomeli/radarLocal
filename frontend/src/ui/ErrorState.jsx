import { AlertTriangle, RotateCw } from "lucide-react";
import { ICON } from "../utils/icons.js";

const ErrorState = ({
  title = "Algo salió mal",
  description = "No pudimos cargar esta información. Intenta de nuevo.",
  onRetry,
  retryLabel = "Reintentar",
  action,
  plain = false,
  className = "",
}) => (
  <div
    className={`rounded-ate-lg p-8 text-center ${
      plain ? "" : "bg-ate-bg-card border border-ate-border"
    } ${className}`}
  >
    <span className="mx-auto mb-3 grid place-items-center w-12 h-12 rounded-ate-full bg-ate-red/10 text-ate-red">
      <AlertTriangle size={ICON.xxl} aria-hidden="true" />
    </span>
    <p className="text-ate-sm font-semibold text-ate-text-primary m-0">{title}</p>
    <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">{description}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold inline-flex items-center justify-center gap-2 px-4"
      >
        <RotateCw size={ICON.md} aria-hidden="true" /> {retryLabel}
      </button>
    )}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export default ErrorState;
