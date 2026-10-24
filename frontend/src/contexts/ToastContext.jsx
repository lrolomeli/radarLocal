import { createContext, useContext, useState, useCallback } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

const ICONS = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

const STYLES = {
  error: "bg-ate-red text-white",
  success: "bg-ate-green text-white",
  info: "bg-ate-ink text-white",
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message, type = "info", duration = 3000) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => remove(id), duration);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ toasts, push }}>
      {children}
      <div
        role="region"
        aria-label="Notificaciones"
        aria-live="polite"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm"
      >
        {toasts.map((t) => {
          const Icon = ICONS[t.type] || ICONS.info;
          return (
            <div
              key={t.id}
              role={t.type === "error" ? "alert" : "status"}
              className={`flex items-start gap-2 rounded-ate-lg px-3 py-3 text-ate-sm font-medium shadow-ate-modal ${
                STYLES[t.type] || STYLES.info
              }`}
              style={{ animation: "toastIn 0.3s ease-out" }}
            >
              <Icon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span className="flex-1 min-w-0">{t.message}</span>
              <button
                type="button"
                onClick={() => remove(t.id)}
                aria-label="Cerrar notificación"
                className="shrink-0 grid place-items-center w-6 h-6 rounded-full bg-white/15 text-white border-none cursor-pointer p-0"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};
