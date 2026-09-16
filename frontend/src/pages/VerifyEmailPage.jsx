import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiClient } from "../services/apiClient.js";
import { AuthShell, primaryBtn, inputClass } from "../components/ui.jsx";

const VerifyEmailPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState("loading"); // loading | success | error
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiClient
      .get(`/auth/verify-email/${token}`)
      .then(() => active && setState("success"))
      .catch((err) => {
        if (!active) return;
        setMessage(err.message);
        setState("error");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthShell title="Verificación de cuenta" backTo="/">
      {state === "loading" && (
        <p className="text-ate-text-hint animate-skeleton-pulse">Verificando tu cuenta…</p>
      )}
      {state === "success" && (
        <div className="animate-fade-slide-up">
          <div className="rounded-ate-lg bg-ate-amber-bg border border-ate-amber/30 px-4 py-3 text-ate-sm text-ate-amber mb-5">
            Tu email ha sido verificado correctamente.
          </div>
          <button className={primaryBtn} onClick={() => navigate("/auth/login?verified=1", { replace: true })}>
            Ir a iniciar sesión
          </button>
        </div>
      )}
      {state === "error" && (
        <div className="rounded-ate-lg bg-ate-red/10 border border-ate-red/30 px-4 py-3 text-ate-sm text-ate-red mb-5">
          {message}
        </div>
      )}
      {state !== "error" && (
        <p className="text-ate-xs text-ate-text-hint mt-6">
          Si deseas un nuevo enlace, inicia sesión y usa "Reenviar verificación".
        </p>
      )}
    </AuthShell>
  );
};

export default VerifyEmailPage;