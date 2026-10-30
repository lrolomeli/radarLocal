import { useState } from "react";
import { MessageSquare } from "lucide-react";
import SuggestionModal from "./SuggestionModal.jsx";

const SuggestionButton = ({ label = "Enviar sugerencia", className = "" }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`ue-touch-target inline-flex items-center justify-center gap-2 rounded-ate-pill bg-ate-ink text-white text-ate-sm font-bold px-5 py-3 ${className}`}
      >
        <MessageSquare size={16} /> {label}
      </button>
      <SuggestionModal open={open} onClose={() => setOpen(false)} />
    </>
  );
};

export default SuggestionButton;
