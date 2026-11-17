import { useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Info, Plus, Receipt, ShoppingBasket } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { marketService } from "../services/marketService.js";
import MarketPurchaseCard from "../components/market/MarketPurchaseCard.jsx";
import Dialog from "../ui/Dialog.jsx";
import EmptyState from "../ui/EmptyState.jsx";
import ErrorState from "../ui/ErrorState.jsx";
import TextField from "../ui/TextField.jsx";

const PAGE_SIZE = 20;

const MarketPage = () => {
  const { isLoggedIn } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState("");

  const {
    data,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["market", "feed"],
    queryFn: ({ pageParam = 0 }) => marketService.feed({ limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });

  const purchases = data?.pages.flat() || [];

  const report = useMutation({
    mutationFn: ({ id, reason }) => marketService.report(id, reason),
    onSuccess: () => {
      push("Reporte enviado. Gracias por cuidar la comunidad.", "success");
      setReportTarget(null);
      setReportReason("");
      queryClient.invalidateQueries({ queryKey: ["market", "feed"] });
    },
    onError: (error) => push(error.message, "error"),
  });

  const openReport = (purchase) => {
    setReportTarget(purchase);
    setReportReason("");
  };

  const closeReport = () => {
    if (report.isPending) return;
    setReportTarget(null);
    setReportReason("");
  };

  const submitReport = () => {
    if (!reportTarget || !reportReason.trim()) return;
    report.mutate({ id: reportTarget.id, reason: reportReason.trim() });
  };

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center gap-2">
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge text-ate-text-primary">
            <ShoppingBasket size={18} />
          </span>
          <div>
            <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">Mercado</h1>
            <p className="m-0 text-ate-2xs text-ate-text-hint">La red de los usuarios</p>
          </div>
        </div>

        <p className="mt-3 mb-0 text-ate-sm text-ate-text-secondary">
          Registra lo que compraste y cuánto pagaste. Ayudas a la comunidad a saber dónde conviene
          comprar.
        </p>

        <div className="flex flex-wrap gap-2 mt-3">
          <Link
            to="/mercado/registrar"
            className="ue-touch-target inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
          >
            <Plus size={14} /> Registrar compra
          </Link>
          {isLoggedIn && (
            <Link
              to="/mercado/mis-compras"
              className="ue-touch-target inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-2xs font-bold text-ate-text-primary no-underline"
            >
              <Receipt size={14} /> Mis compras
            </Link>
          )}
        </div>

        <p className="mt-3 mb-0 flex items-start gap-1.5 text-ate-2xs text-ate-text-hint">
          <Info size={12} className="shrink-0 mt-0.5" />
          Los negocios no participan aquí: solo los usuarios registran y deciden.
        </p>
      </section>

      <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">Compras recientes</h2>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-20 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="No pudimos cargar el mercado"
          description="Revisa tu conexión e intenta de nuevo."
          onRetry={refetch}
        />
      ) : !purchases.length ? (
        <EmptyState
          icon={ShoppingBasket}
          title="Aún no hay compras"
          description="Sé el primero en registrar lo que compraste en tu negocio de confianza."
          action={
            <Link
              to="/mercado/registrar"
              className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
            >
              <Plus size={14} /> Registrar compra
            </Link>
          }
        />
      ) : (
        <>
          <ul className="list-none p-0 m-0 space-y-2">
            {purchases.map((purchase) => (
              <li key={purchase.id}>
                <MarketPurchaseCard purchase={purchase} onReport={openReport} />
              </li>
            ))}
          </ul>

          {hasNextPage && (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="mt-3 w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card py-2.5 text-ate-sm font-semibold text-ate-text-primary disabled:opacity-50"
            >
              {isFetchingNextPage ? "Cargando…" : "Cargar más"}
            </button>
          )}
        </>
      )}

      <Dialog
        open={Boolean(reportTarget)}
        onClose={closeReport}
        label="Reportar compra"
        zIndex={700}
        panelClassName="p-5"
      >
        <h2 className="text-ate-md font-bold text-ate-text-primary m-0 mb-2">Reportar compra</h2>
        <p className="text-ate-sm text-ate-text-secondary m-0 mb-3">
          Cuéntanos qué está mal en este registro. Lo revisaremos.
        </p>
        <TextField
          label="Motivo"
          multiline
          rows={3}
          value={reportReason}
          onChange={(event) => setReportReason(event.target.value)}
          placeholder="Ej. el precio no coincide, el negocio no existe…"
          maxLength={500}
        />
        <div className="flex gap-2 mt-4">
          <button
            type="button"
            onClick={closeReport}
            disabled={report.isPending}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submitReport}
            disabled={report.isPending || !reportReason.trim()}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-red text-white text-ate-sm font-semibold disabled:opacity-50"
          >
            {report.isPending ? "Enviando…" : "Enviar reporte"}
          </button>
        </div>
      </Dialog>
    </main>
  );
};

export default MarketPage;
