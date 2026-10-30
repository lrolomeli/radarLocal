const pad = (value) => String(value).padStart(2, "0");

const iso = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const today = () => new Date();

const shiftDays = (days) => {
  const date = today();
  date.setDate(date.getDate() - days);
  return iso(date);
};

const PRESETS = [
  { key: "7d", label: "7 días", days: 7 },
  { key: "30d", label: "30 días", days: 30 },
  { key: "90d", label: "90 días", days: 90 },
  { key: "365d", label: "12 meses", days: 365 },
  { key: "all", label: "Todo", all: true },
];

const inputClass =
  "h-9 px-2.5 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-xs text-ate-text-primary outline-none focus:border-ate-border-strong";

const activePreset = (value) => {
  if (value.all) return "all";
  if (!value.from || !value.to) return "";
  const days = Math.round(
    (new Date(`${value.to}T00:00:00`) - new Date(`${value.from}T00:00:00`)) / 86400000
  ) + 1;
  const preset = PRESETS.find((item) => item.days === days);
  return preset?.key || "";
};

const PeriodFilter = ({ value, onChange, className = "" }) => {
  const current = activePreset(value);

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.key}
            type="button"
            onClick={() =>
              onChange(
                preset.all
                  ? { from: "", to: "", all: true }
                  : { from: shiftDays(preset.days - 1), to: iso(today()), all: false }
              )
            }
            className={`px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
              current === preset.key
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <label className="sr-only" htmlFor="analytics-from">
          Fecha inicial
        </label>
        <input
          id="analytics-from"
          type="date"
          value={value.from || ""}
          onChange={(event) => onChange({ ...value, from: event.target.value, all: false })}
          className={inputClass}
        />
        <span className="text-ate-2xs text-ate-text-hint">a</span>
        <label className="sr-only" htmlFor="analytics-to">
          Fecha final
        </label>
        <input
          id="analytics-to"
          type="date"
          value={value.to || ""}
          onChange={(event) => onChange({ ...value, to: event.target.value, all: false })}
          className={inputClass}
        />
      </div>
    </div>
  );
};

export { PeriodFilter };
export default PeriodFilter;
