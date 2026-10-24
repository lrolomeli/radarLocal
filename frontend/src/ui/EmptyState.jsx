import { ICON } from "../utils/icons.js";

const EmptyState = ({ icon: Icon, title, description, action, plain = false, className = "" }) => (
  <div
    className={`rounded-ate-lg p-8 text-center ${
      plain ? "" : "bg-ate-bg-card border border-ate-border"
    } ${className}`}
  >
    {Icon && (
      <span className="mx-auto mb-3 grid place-items-center w-12 h-12 rounded-ate-full bg-ate-bg-badge text-ate-text-hint">
        <Icon size={ICON.xxl} aria-hidden="true" />
      </span>
    )}
    {title && <p className="text-ate-sm font-semibold text-ate-text-primary m-0">{title}</p>}
    {description && (
      <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default EmptyState;
