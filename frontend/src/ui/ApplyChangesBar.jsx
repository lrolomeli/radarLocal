import { Loader2, Save } from "lucide-react";

const ApplyChangesBar = ({
  visible,
  saving = false,
  disabled = false,
  onApply,
  label = "Aplicar cambios",
  savingLabel = "Aplicando…",
}) => {
  if (!visible) return null;

  return (
    <div className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-40 w-[calc(100%-2.5rem)] max-w-[440px] -translate-x-1/2 lg:bottom-8 lg:left-auto lg:right-8 lg:w-auto lg:max-w-none lg:translate-x-0">
      <button
        type="button"
        onClick={onApply}
        disabled={saving || disabled}
        className="w-full ue-touch-target inline-flex items-center justify-center gap-2 rounded-ate-lg bg-ate-ink px-5 text-ate-sm font-bold text-white shadow-ate-modal disabled:opacity-50 lg:w-auto"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
        {saving ? savingLabel : label}
      </button>
    </div>
  );
};

export default ApplyChangesBar;
