import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ticket, Check, Gift, Clock } from "lucide-react";
import { couponService } from "../services/couponService.js";
import { useToast } from "../contexts/ToastContext.jsx";

const formatDate = (value) => {
  if (!value) return null;
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(value));
};

const statusLabel = (redemption) => {
  if (redemption.status === "available") return "Disponible";
  if (redemption.status === "used") return "Usado";
  return "Expirado";
};

const CouponsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [code, setCode] = useState("");

  const { data: coupons, isLoading } = useQuery({
    queryKey: ["coupons", "mine"],
    queryFn: () => couponService.mine(),
  });

  const redeem = useMutation({
    mutationFn: () => couponService.redeem(code),
    onSuccess: (coupon) => {
      setCode("");
      queryClient.invalidateQueries({ queryKey: ["coupons", "mine"] });
      push(`Cupón ${coupon.code} canjeado`, "success");
    },
    onError: (err) => push(err.message, "error"),
  });

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <p className="text-ate-sm text-ate-text-secondary m-0 mb-4">
        Canjea un código y obtén envío gratis en un pedido. Elige el cupón al confirmar tu compra.
      </p>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Ticket size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Canjear cupón</h2>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Código (ej. AYT-BIENVENIDA)"
            className="flex-1 min-w-0 px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-input text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
          />
          <button
            type="button"
            onClick={() => redeem.mutate()}
            disabled={redeem.isPending || !code.trim()}
            className="ue-touch-target shrink-0 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold px-4 disabled:opacity-50"
          >
            {redeem.isPending ? "Canjeando…" : "Canjear"}
          </button>
        </div>
      </section>

      <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">Mis cupones</h2>

      {isLoading ? (
        <div className="h-24 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      ) : !coupons?.length ? (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <Gift size={26} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            Aún no tienes cupones. Canjea un código para empezar.
          </p>
        </div>
      ) : (
        <ul className="list-none p-0 m-0 space-y-2">
          {coupons.map((coupon) => {
            const available = coupon.status === "available";
            return (
              <li
                key={coupon.id}
                className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 flex items-center gap-3"
              >
                <span
                  className={`grid place-items-center w-9 h-9 shrink-0 rounded-full ${
                    available ? "bg-ate-amber-bg" : "bg-ate-bg-badge"
                  }`}
                >
                  {available ? (
                    <Check size={16} className="text-ate-text-savings" />
                  ) : (
                    <Ticket size={16} className="text-ate-text-hint" />
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                    Envío gratis · {coupon.code}
                  </span>
                  {coupon.description && (
                    <span className="block text-ate-2xs text-ate-text-secondary truncate">
                      {coupon.description}
                    </span>
                  )}
                  <span className="flex flex-wrap items-center gap-x-2 text-ate-2xs text-ate-text-hint mt-0.5">
                    <span className={`font-semibold ${available ? "text-ate-green" : ""}`}>
                      {statusLabel(coupon)}
                    </span>
                    {coupon.business_name && <span>· Solo en {coupon.business_name}</span>}
                    {coupon.expires_at && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={10} /> Vence {formatDate(coupon.expires_at)}
                      </span>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
};

export default CouponsPage;
