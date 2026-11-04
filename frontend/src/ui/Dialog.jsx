import { useModalA11y } from "../hooks/useModalA11y.js";

const Dialog = ({
  open,
  onClose,
  label,
  variant = "center",
  zIndex = 650,
  className = "",
  panelClassName = "",
  animation = "animate-fade-slide-up",
  initialFocusRef,
  closeOnEscape = true,
  children,
}) => {
  const panelRef = useModalA11y({ open, onClose, initialFocusRef, closeOnEscape });

  if (!open) return null;

  const isSheet = variant === "sheet";
  const isSpotlight = variant === "spotlight";
  const isFull = variant === "full";

  const position = isFull
    ? "items-start justify-center p-2"
    : isSheet
      ? "items-end justify-center"
      : isSpotlight
        ? "items-start justify-center px-3 pt-[10vh]"
        : "items-center justify-center px-6";

  const panel = isFull
    ? "w-full max-w-[calc(480px-1rem)] h-[calc(100dvh-1rem)] flex flex-col overflow-hidden rounded-ate-lg"
    : isSheet
      ? "w-full max-w-[480px] rounded-t-ate-lg max-h-[92vh]"
      : isSpotlight
        ? "w-full max-w-[480px] min-h-40 max-h-[68vh] flex flex-col overflow-hidden rounded-ate-lg border border-ate-border"
        : "w-full max-w-sm rounded-ate-lg";

  return (
    <div className={`fixed inset-0 flex ${position}`} style={{ zIndex }}>
      <div
        className="absolute inset-0 bg-ate-overlay animate-backdrop-in"
        onClick={() => onClose?.()}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`relative bg-ate-bg-card shadow-ate-modal outline-none ${animation} ${panel} ${panelClassName} ${className}`}
      >
        {children}
      </div>
    </div>
  );
};

export default Dialog;
