import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { superExternalSalesService } from "../../services/superAnalyticsService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import PeriodFilter from "../../components/super/PeriodFilter.jsx";
import ExternalSaleFormModal from "../../components/super/ExternalSaleFormModal.jsx";
import CsvImportModal from "../../components/super/CsvImportModal.jsx";
import EmptyState from "../../ui/EmptyState.jsx";
import Skeleton from "../../ui/Skeleton.jsx";
import { formatPrice } from "../../utils/units.js";

const CHANNELS = [
  { value: "", label: "Todos" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Teléfono" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "other", label: "Otro" },
];

const CHANNEL_LABEL = {
  whatsapp: "WhatsApp",
  phone: "Teléfono",
  instagram: "Instagram",
  facebook: "Facebook",
  other: "Otro",
};

const PAGE_SIZE = 50;

const inputClass =
  "w-full h-10 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" }).format(
    new Date(`${String(value).slice(0, 10)}T00:00:00`)
  );
};

const SummaryCard = ({ label, value, hint }) => (
  <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3.5">
    <p className="text-ate-2xs font-semibold text-ate-text-secondary m-0">{label}</p>
    <p className="text-ate-2xl font-bold text-ate-text-primary m-0 mt-1">{value}</p>
    {hint && <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5">{hint}</p>}
  </div>
);

const ExternalSalesPage = () => {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 29);
    const iso = (date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
        date.getDate()
      ).padStart(2, "0")}`;
    return { from: iso(from), to: iso(to), all: false };
  });
  const [businessId, setBusinessId] = useState("");
  const [channel, setChannel] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: businesses } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });

  const filters = useMemo(
    () => ({
      from: period.from || undefined,
      to: period.to || undefined,
      all: period.all ? 1 : undefined,
      business_id: businessId || undefined,
      channel: channel || undefined,
      q: debounced || undefined,
    }),
    [period, businessId, channel, debounced]
  );

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } =
    useInfiniteQuery({
      queryKey: ["super", "external-sales", filters],
      queryFn: ({ pageParam }) =>
        superExternalSalesService.list({ ...filters, limit: PAGE_SIZE, offset: pageParam }),
      initialPageParam: 0,
      getNextPageParam: (lastPage) =>
        lastPage.has_more ? lastPage.offset + lastPage.sales.length : undefined,
    });

  const sales = useMemo(() => {
    const seen = new Set();
    return (data?.pages.flatMap((page) => page.sales) || []).filter((sale) => {
      if (seen.has(sale.id)) return false;
      seen.add(sale.id);
      return true;
    });
  }, [data]);

  const summary = data?.pages[0]?.summary || {
    sales_count: 0,
    revenue: 0,
    cost: 0,
    gross_margin: 0,
  };
  const total = data?.pages[0]?.total || 0;

  const refreshAll = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ["super", "analytics"] });
  };

  const remove = async (sale) => {
    if (!window.confirm(`¿Eliminar la venta del ${formatDate(sale.sale_date)}?`)) return;
    try {
      await superExternalSalesService.remove(sale.id);
      push("Venta eliminada", "success");
      refreshAll();
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="pb-12 space-y-4">
      <p className="text-ate-xs text-ate-text-secondary m-0 max-w-3xl">
        Registra ventas hechas por WhatsApp, teléfono u otros canales. Se suman a las ventas totales
        del negocio, pero no generan comisión de plataforma.
      </p>

      <div className="flex flex-col gap-2">
        <PeriodFilter value={period} onChange={setPeriod} />
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="sr-only">Negocio</span>
            <select
              value={businessId}
              onChange={(event) => setBusinessId(event.target.value)}
              className={inputClass}
            >
              <option value="">Todos los negocios</option>
              {(businesses || []).map((business) => (
                <option key={business.id} value={business.id}>
                  {business.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Canal</span>
            <select
              value={channel}
              onChange={(event) => setChannel(event.target.value)}
              className={inputClass}
            >
              {CHANNELS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <div className="relative sm:col-span-2">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar cliente, descripción, referencia o negocio…"
              aria-label="Buscar ventas externas"
              className="w-full h-10 pl-9 pr-9 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint outline-none focus:border-ate-border-strong"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 grid place-items-center w-7 h-7 rounded-full bg-ate-bg-badge text-ate-text-secondary"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold px-3.5 py-2.5"
        >
          <Plus size={14} /> Registrar venta
        </button>
        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold px-3.5 py-2.5"
        >
          <Upload size={14} /> Importar CSV
        </button>
      </div>

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <SummaryCard label="Ventas registradas" value={formatPrice(summary.revenue)} hint={`${summary.sales_count} registros`} />
        <SummaryCard label="Costo de venta" value={formatPrice(summary.cost)} />
        <SummaryCard label="Margen bruto" value={formatPrice(summary.gross_margin)} />
        <SummaryCard
          label="Margen %"
          value={summary.revenue ? `${((summary.gross_margin / summary.revenue) * 100).toFixed(1)}%` : "—"}
        />
      </section>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-14 rounded-ate-lg" />
          ))}
        </div>
      ) : sales.length ? (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-ate-2xs border-collapse min-w-[820px]">
              <thead>
                <tr className="text-left text-ate-text-hint bg-ate-bg-page">
                  <th className="py-2.5 px-3 font-semibold">Fecha</th>
                  <th className="py-2.5 px-3 font-semibold">Negocio</th>
                  <th className="py-2.5 px-3 font-semibold">Canal</th>
                  <th className="py-2.5 px-3 font-semibold">Cliente / descripción</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Monto</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Costo</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Margen</th>
                  <th className="py-2.5 px-3 font-semibold">Referencia</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => {
                  const margin = Number(sale.amount) - Number(sale.cost);
                  return (
                    <tr key={sale.id} className="border-t border-ate-border">
                      <td className="py-2 px-3 whitespace-nowrap">{formatDate(sale.sale_date)}</td>
                      <td className="py-2 px-3">
                        {sale.business_name || <span className="text-ate-text-hint">Sin negocio</span>}
                      </td>
                      <td className="py-2 px-3">{CHANNEL_LABEL[sale.channel] || sale.channel}</td>
                      <td className="py-2 px-3 max-w-[260px]">
                        <span className="block truncate text-ate-text-primary">
                          {sale.customer_name || sale.description || "—"}
                        </span>
                        {sale.description && sale.customer_name && (
                          <span className="block truncate text-ate-text-hint">{sale.description}</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold">{formatPrice(sale.amount)}</td>
                      <td className="py-2 px-3 text-right">{formatPrice(sale.cost)}</td>
                      <td
                        className={`py-2 px-3 text-right font-semibold ${
                          margin < 0 ? "text-ate-red" : "text-ate-green"
                        }`}
                      >
                        {formatPrice(margin)}
                      </td>
                      <td className="py-2 px-3 text-ate-text-secondary">{sale.reference || "—"}</td>
                      <td className="py-2 px-3">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(sale);
                              setFormOpen(true);
                            }}
                            aria-label="Editar venta"
                            className="grid place-items-center w-8 h-8 rounded-full bg-ate-bg-badge text-ate-text-secondary"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(sale)}
                            aria-label="Eliminar venta"
                            className="grid place-items-center w-8 h-8 rounded-full bg-ate-bg-badge text-ate-red"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-3 py-2 border-t border-ate-border">
            <span className="text-ate-2xs text-ate-text-hint">
              {sales.length} de {total} ventas
            </span>
            {hasNextPage && (
              <button
                type="button"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="text-ate-2xs font-semibold text-ate-text-link disabled:opacity-50"
              >
                {isFetchingNextPage ? "Cargando…" : "Cargar más"}
              </button>
            )}
          </div>
        </section>
      ) : (
        <EmptyState
          icon={MessageCircle}
          title="Sin ventas externas en el periodo"
          description="Registra una venta manualmente o importa un CSV para empezar a medir WhatsApp y otros canales."
          action={
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold px-3.5 py-2.5"
            >
              Registrar venta
            </button>
          }
        />
      )}

      <ExternalSaleFormModal
        open={formOpen}
        sale={editing}
        businesses={businesses || []}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          push(editing ? "Venta actualizada" : "Venta registrada", "success");
          refreshAll();
        }}
      />

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(result) => {
          push(`Se importaron ${result.imported} ventas`, "success");
          refreshAll();
        }}
      />
    </div>
  );
};

export { ExternalSalesPage };
export default ExternalSalesPage;
