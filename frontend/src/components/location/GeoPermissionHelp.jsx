import { geoPermissionHelp } from "../../utils/geoHelp.js";

const GeoPermissionHelp = ({ className = "" }) => {
  const { title, steps } = geoPermissionHelp();

  return (
    <div
      className={`rounded-ate-lg border border-ate-border bg-ate-bg-badge p-3 ${className}`}
      aria-live="polite"
    >
      <p className="text-ate-xs font-semibold text-ate-text-primary m-0 mb-1">{title}</p>
      <ol className="m-0 pl-4 flex flex-col gap-1 text-ate-2xs text-ate-text-hint">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
};

export default GeoPermissionHelp;
