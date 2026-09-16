const Toggle = ({ active, onToggle, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={active}
    aria-label={label}
    onClick={() => onToggle?.(!active)}
    className={`relative w-11 h-6 rounded-ate-full border-none cursor-pointer transition-colors shrink-0 ${
      active ? "bg-ate-green" : "bg-ate-border-muted"
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
        active ? "translate-x-5" : "translate-x-0"
      }`}
    />
  </button>
);

export default Toggle;