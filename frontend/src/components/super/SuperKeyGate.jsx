import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, KeyRound, ShieldCheck } from "lucide-react";
import { apiClient } from "../../services/apiClient.js";
import { superKeyStore, SUPER_KEY_INVALID_EVENT } from "../../services/superKeyStore.js";
import { useBack } from "../../hooks/useBack.js";

const SuperKeyGate = ({ children }) => {
  const goBack = useBack("/");
  const [keyValue, setKeyValue] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const verifyKey = useCallback(async (candidate) => {
    setChecking(true);
    setError("");
    superKeyStore.set(candidate);
    try {
      await apiClient.post("/_super/security/verify");
      if (mountedRef.current) setAuthorized(true);
    } catch (err) {
      superKeyStore.clear();
      if (mountedRef.current) {
        setAuthorized(false);
        setError(err.message || "Clave incorrecta");
      }
    } finally {
      if (mountedRef.current) setChecking(false);
    }
  }, []);

  useEffect(() => {
    const stored = superKeyStore.get();
    if (stored) {
      verifyKey(stored);
    } else {
      setChecking(false);
    }
  }, [verifyKey]);

  useEffect(() => {
    const onInvalid = () => {
      setAuthorized(false);
      setKeyValue("");
      setChecking(false);
      setError("La clave cambió o expiró. Ingrésala de nuevo.");
    };
    window.addEventListener(SUPER_KEY_INVALID_EVENT, onInvalid);
    return () => window.removeEventListener(SUPER_KEY_INVALID_EVENT, onInvalid);
  }, []);

  if (authorized) return children;

  const submit = async (event) => {
    event.preventDefault();
    const candidate = keyValue.trim();
    if (!candidate || checking) return;
    await verifyKey(candidate);
    setKeyValue("");
  };

  return (
    <main className="min-h-screen bg-ate-bg-page px-5 py-8 animate-fade-slide-up">
      <div className="max-w-sm mx-auto">
        <button
          type="button"
          onClick={goBack}
          aria-label="Regresar"
          className="ue-touch-target grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary mb-6"
        >
          <ChevronLeft size={24} />
        </button>

        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-5">
          <div className="flex items-center gap-3 mb-4">
            <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-ate-amber-bg">
              <ShieldCheck size={20} className="text-ate-amber" />
            </span>
            <div>
              <h1 className="text-ate-lg font-bold text-ate-text-primary m-0">Clave de seguridad</h1>
              <p className="text-ate-2xs text-ate-text-hint m-0">
                Acceso exclusivo para super administradores
              </p>
            </div>
          </div>

          {checking ? (
            <p className="text-ate-sm text-ate-text-secondary m-0">Verificando clave…</p>
          ) : (
            <form onSubmit={submit}>
              <label className="block mb-4">
                <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                  Clave del panel
                </span>
                <input
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={keyValue}
                  onChange={(event) => setKeyValue(event.target.value)}
                  placeholder="Ingresa la clave de .env"
                  className="w-full h-12 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong"
                />
              </label>

              {error && <p className="text-ate-xs text-ate-red m-0 mb-3">{error}</p>}

              <button
                type="submit"
                disabled={checking || !keyValue.trim()}
                className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <KeyRound size={16} /> Entrar al panel
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
};

export default SuperKeyGate;
