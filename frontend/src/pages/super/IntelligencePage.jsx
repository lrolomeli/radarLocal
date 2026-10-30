import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  BarChart3,
  CalendarClock,
  DollarSign,
  Package,
  Percent,
  PieChart,
  Repeat,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";
import { superAnalyticsService } from "../../services/superAnalyticsService.js";
import { superSettingsService } from "../../services/superSettingsService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import PeriodFilter from "../../components/super/PeriodFilter.jsx";
import KpiCard from "../../components/super/KpiCard.jsx";
import TrendChart from "../../components/super/TrendChart.jsx";
import InsightCard from "../../components/super/InsightCard.jsx";
import Skeleton from "../../ui/Skeleton.jsx";
import EmptyState from "../../ui/EmptyState.jsx";
import { formatPrice } from "../../utils/units.js";

const TABS = [
  { key: "overview", label: "Resumen" },
  { key: "growth", label: "Crecimiento" },
  { key: "operations", label: "Operación" },
  { key: "businesses", label: "Negocios" },
  { key: "value", label: "Valor" },
];

const DOW = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const HEALTH = {
  creciendo: { label: "Creciendo", className: "text-ate-green" },
  estable: { label: "Estable", className: "text-ate-text-secondary" },
  en_riesgo: { label: "En riesgo", className: "text-ate-amber" },
  sin_ventas: { label: "Sin ventas", className: "text-ate-red" },
  sin_pedidos_recientes: { label: "Sin pedidos recientes", className: "text-ate-amber" },
};

const inputClass =
  "h-9 px-2.5 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-xs text-ate-text-primary outline-none focus:border-ate-border-strong";

const formatDate = (value) => {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" }).format(
    new Date(value)
  );
};

const formatPct = (value) => `${Number(value || 0).toFixed(1)}%`;

const Panel = ({ title, action, children, className = "" }) => (
  <section className={`rounded-ate-lg bg-ate-bg-card border border-ate-border ${className}`}>
    <div className="flex items-center gap-2 px-4 pt-3.5 pb-2 border-b border-ate-border">
      <h2 className="flex-1 text-ate-sm font-bold text-ate-text-primary m-0">{title}</h2>
      {action}
    </div>
    <div className="p-3">{children}</div>
  </section>
);

const LoadingBlock = () => (
  <div className="space-y-3">
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-24 rounded-ate-lg" />
      ))}
    </div>
    <Skeleton className="h-64 rounded-ate-lg" />
  </div>
);

const Bars = ({ items, valueKey = "orders", labelKey = "label" }) => {
  const max = Math.max(...items.map((item) => Number(item[valueKey]) || 0), 1);
  return (
    <div className="flex items-end gap-1 h-32">
      {items.map((item) => {
        const value = Number(item[valueKey]) || 0;
        return (
          <div
            key={item[labelKey]}
            className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1"
            title={`${item[labelKey]}: ${value}`}
          >
            <div
              className="w-full bg-ate-ink rounded-t-sm"
              style={{ height: `${Math.max((value / max) * 100, value > 0 ? 2 : 0)}%` }}
            />
            <span className="text-ate-3xs text-ate-text-hint truncate w-full text-center">
              {item[labelKey]}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const IntelligencePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((item) => item.key === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "overview";
  const setTab = (key) =>
    setSearchParams(key === "overview" ? {} : { tab: key }, { replace: true });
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
  const { push } = useToast();
  const queryClient = useQueryClient();

  const params = useMemo(
    () => ({
      from: period.from || undefined,
      to: period.to || undefined,
      all: period.all ? 1 : undefined,
      business_id: businessId || undefined,
    }),
    [period, businessId]
  );

  const { data: businesses } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });

  const overview = useQuery({
    queryKey: ["super", "analytics", "overview", params],
    queryFn: () => superAnalyticsService.overview(params),
    enabled: tab === "overview",
  });

  const growth = useQuery({
    queryKey: ["super", "analytics", "growth", params],
    queryFn: () => superAnalyticsService.growth(params),
    enabled: tab === "growth",
  });

  const operations = useQuery({
    queryKey: ["super", "analytics", "operations", params],
    queryFn: () => superAnalyticsService.operations(params),
    enabled: tab === "operations",
  });

  const businessRoi = useQuery({
    queryKey: ["super", "analytics", "businesses", params],
    queryFn: () => superAnalyticsService.businesses(params),
    enabled: tab === "businesses",
  });

  const valuation = useQuery({
    queryKey: ["super", "analytics", "valuation", params],
    queryFn: () => superAnalyticsService.valuation(params),
    enabled: tab === "value",
  });

  return (
    <div className="pb-12 space-y-4">
      <p className="text-ate-xs text-ate-text-secondary m-0 max-w-3xl">
        Ventas, márgenes, crecimiento y valor del negocio con datos de la app y de ventas externas
        (WhatsApp u otros canales). Las ventas externas no generan comisión de plataforma.
      </p>

      <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
        <PeriodFilter value={period} onChange={setPeriod} />
        <label className="flex items-center gap-2 text-ate-xs text-ate-text-secondary">
          <span className="font-semibold">Negocio</span>
          <select
            value={businessId}
            onChange={(event) => setBusinessId(event.target.value)}
            className={`${inputClass} min-w-[180px]`}
          >
            <option value="">Todos</option>
            {(businesses || []).map((business) => (
              <option key={business.id} value={business.id}>
                {business.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`shrink-0 px-3.5 py-2 rounded-ate-pill text-ate-xs font-semibold border ${
              tab === item.key
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab query={overview} />}
      {tab === "growth" && <GrowthTab query={growth} />}
      {tab === "operations" && <OperationsTab query={operations} />}
      {tab === "businesses" && <BusinessesTab query={businessRoi} />}
      {tab === "value" && (
        <ValueTab
          query={valuation}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["super", "analytics"] });
            push("Supuestos de valoración actualizados", "success");
          }}
          onError={(message) => push(message, "error")}
        />
      )}
    </div>
  );
};

const OverviewTab = ({ query }) => {
  if (query.isLoading) return <LoadingBlock />;
  if (query.isError) {
    return <EmptyState title="No se pudo cargar la inteligencia" description={query.error?.message} />;
  }
  const data = query.data;
  if (!data) return null;
  const kpis = data.kpis;

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard
          icon={ShoppingBag}
          label="Ventas app"
          value={kpis.app_sales}
          money
          growth={kpis.growth.app_sales}
          hint={`${kpis.orders} pedidos entregados`}
        />
        <KpiCard
          icon={Wallet}
          label="Ventas externas"
          value={kpis.external_revenue}
          money
          growth={kpis.growth.external_revenue}
          hint="WhatsApp y otros canales"
          tone="amber"
        />
        <KpiCard
          icon={DollarSign}
          label="Ventas totales"
          value={kpis.total_sales}
          money
          hint="App + externas"
        />
        <KpiCard
          icon={Percent}
          label="Take rate"
          value={`${Number(kpis.take_rate || 0).toFixed(1)}%`}
          hint={`Ingreso ${formatPrice(kpis.platform_revenue)}`}
        />
        <KpiCard
          icon={PieChart}
          label="Ticket promedio"
          value={kpis.avg_ticket}
          money
          growth={kpis.growth.avg_ticket}
        />
        <KpiCard
          icon={BarChart3}
          label="Margen de contribución"
          value={kpis.contribution_margin}
          money
          hint={`Subsidios ${formatPrice(kpis.subsidies)}`}
          tone="green"
        />
        <KpiCard
          icon={Package}
          label="Margen externo"
          value={kpis.external_gross_margin}
          money
          hint={`${formatPct(kpis.external_margin_pct)} sobre ventas externas`}
        />
        <KpiCard
          icon={CalendarClock}
          label="Pedidos perdidos"
          value={kpis.lost_orders}
          hint={`${formatPct(kpis.lost_rate)} de los creados`}
          tone={kpis.lost_orders ? "amber" : "default"}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title="Tendencia de ventas" className="xl:col-span-8">
          <TrendChart series={data.series} />
        </Panel>
        <Panel title="Qué está pasando" className="xl:col-span-4">
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {data.insights.length ? (
              data.insights.map((insight) => <InsightCard key={insight.id} insight={insight} />)
            ) : (
              <p className="text-ate-xs text-ate-text-hint m-0 py-6 text-center">
                Aún no hay suficientes datos para generar insights.
              </p>
            )}
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title="Margen de la plataforma" className="xl:col-span-6">
          <dl className="grid grid-cols-2 gap-3 m-0 text-ate-xs">
            <div>
              <dt className="text-ate-text-hint">Ingreso devengado</dt>
              <dd className="font-bold text-ate-text-primary m-0">{formatPrice(kpis.platform_revenue)}</dd>
            </div>
            <div>
              <dt className="text-ate-text-hint">Comisión cobrada</dt>
              <dd className="font-bold text-ate-text-primary m-0">
                {formatPrice(kpis.business_commission_collected)}
              </dd>
            </div>
            <div>
              <dt className="text-ate-text-hint">Comisión de negocios devengada</dt>
              <dd className="font-bold text-ate-text-primary m-0">
                {formatPrice(kpis.business_commission_accrued)}
              </dd>
            </div>
            <div>
              <dt className="text-ate-text-hint">Subsidios / descuentos</dt>
              <dd className="font-bold text-ate-red m-0">−{formatPrice(kpis.subsidies)}</dd>
            </div>
            <div>
              <dt className="text-ate-text-hint">Contribución</dt>
              <dd className="font-bold text-ate-green m-0">{formatPrice(kpis.contribution_margin)}</dd>
            </div>
            <div>
              <dt className="text-ate-text-hint">Tiempo promedio de entrega</dt>
              <dd className="font-bold text-ate-text-primary m-0">
                {Number(kpis.avg_delivery_minutes || 0).toFixed(0)} min
              </dd>
            </div>
          </dl>
          <p className="text-ate-2xs text-ate-text-hint m-0 mt-3">
            El ingreso de plataforma son comisiones devengadas. En modo driver_risk no se cobra
            comisión en pedidos Aytencargo; por eso puede ser bajo o cero.
          </p>
        </Panel>
        <Panel title="Top productos del periodo" className="xl:col-span-6">
          {data.top_products.length ? (
            <ul className="list-none p-0 m-0 divide-y divide-ate-border">
              {data.top_products.map((product, index) => (
                <li key={`${product.product_id}-${product.name}`} className="flex items-center gap-2 py-2">
                  <span className="text-ate-2xs font-bold text-ate-text-hint w-5">{index + 1}.</span>
                  <span className="min-w-0 flex-1 text-ate-xs font-semibold text-ate-text-primary truncate">
                    {product.name}
                  </span>
                  <span className="text-ate-2xs text-ate-text-hint">{Number(product.units)} u.</span>
                  <span className="text-ate-xs font-semibold text-ate-text-primary">
                    {formatPrice(product.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ate-xs text-ate-text-hint m-0 py-6 text-center">Sin ventas de productos.</p>
          )}
        </Panel>
      </div>
    </div>
  );
};

const GrowthTab = ({ query }) => {
  if (query.isLoading) return <LoadingBlock />;
  if (query.isError) {
    return <EmptyState title="No se pudo cargar crecimiento" description={query.error?.message} />;
  }
  const data = query.data;
  if (!data) return null;
  const kpis = data.kpis;
  const maxOffset = 6;

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard icon={Users} label="Clientes" value={kpis.customers} growth={kpis.growth_customers} />
        <KpiCard
          icon={Users}
          label="Nuevos clientes"
          value={kpis.new_customers}
          hint={`${kpis.returning_customers} recurrentes`}
        />
        <KpiCard
          icon={Repeat}
          label="Recompra"
          value={`${Number(kpis.repeat_rate || 0).toFixed(1)}%`}
          hint={`${kpis.repeat_customers} con 2+ pedidos`}
        />
        <KpiCard
          icon={ShoppingBag}
          label="Pedidos por cliente"
          value={Number(kpis.orders_per_customer || 0).toFixed(2)}
          hint={`Ticket ${formatPrice(kpis.avg_ticket)}`}
        />
      </section>

      <Panel
        title="Retención por cohorte"
        action={
          <span className="text-ate-2xs text-ate-text-hint">
            % de clientes que vuelven a pedir por mes
          </span>
        }
      >
        {data.cohorts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-ate-2xs border-collapse">
              <thead>
                <tr className="text-ate-text-hint text-left">
                  <th className="py-2 pr-3 font-semibold">Cohorte</th>
                  <th className="py-2 pr-3 font-semibold">Clientes</th>
                  {Array.from({ length: maxOffset + 1 }, (_, offset) => (
                    <th key={offset} className="py-2 px-2 font-semibold text-center">
                      M{offset}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.cohorts.map((cohort) => {
                  const byOffset = new Map(cohort.values.map((item) => [item.offset, item]));
                  return (
                    <tr key={cohort.month} className="border-t border-ate-border">
                      <td className="py-2 pr-3 font-semibold text-ate-text-primary whitespace-nowrap">
                        {cohort.month}
                      </td>
                      <td className="py-2 pr-3 text-ate-text-secondary">{cohort.size}</td>
                      {Array.from({ length: maxOffset + 1 }, (_, offset) => {
                        const item = byOffset.get(offset);
                        return (
                          <td
                            key={offset}
                            className={`py-2 px-2 text-center font-semibold ${
                              item ? "text-ate-text-primary" : "text-ate-text-hint"
                            }`}
                          >
                            {item ? `${Number(item.pct).toFixed(0)}%` : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-ate-xs text-ate-text-hint m-0 py-6 text-center">
            Aún no hay cohortes suficientes.
          </p>
        )}
      </Panel>

      <Panel title="Lectura rápida">
        <ul className="list-none p-0 m-0 space-y-2 text-ate-xs text-ate-text-secondary">
          <li>
            La recompra mide clientes con 2 o más pedidos entregados en el periodo. Un valor bajo
            indica que la app todavía no se vuelve hábito.
          </li>
          <li>
            Un cliente recurrente ya pidió antes del periodo; uno nuevo hizo su primer pedido dentro
            del periodo.
          </li>
          <li>
            Las cohortes agrupan clientes por mes de primera compra y muestran qué porcentaje vuelve
            a pedir en los meses siguientes.
          </li>
        </ul>
      </Panel>
    </div>
  );
};

const OperationsTab = ({ query }) => {
  if (query.isLoading) return <LoadingBlock />;
  if (query.isError) {
    return <EmptyState title="No se pudo cargar operación" description={query.error?.message} />;
  }
  const data = query.data;
  if (!data) return null;
  const kpis = data.kpis;
  const hourItems = data.demand.hours.map((item) => ({
    label: String(item.hour).padStart(2, "0"),
    orders: item.orders,
  }));
  const dayItems = data.demand.days.map((item) => ({
    label: DOW[item.dow].slice(0, 3),
    orders: item.orders,
  }));

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard icon={ShoppingBag} label="Pedidos entregados" value={kpis.orders} hint={`${formatPrice(kpis.app_sales)} vendidos`} />
        <KpiCard icon={PieChart} label="Ticket promedio" value={kpis.avg_ticket} money />
        <KpiCard
          icon={CalendarClock}
          label="Tiempo de entrega"
          value={`${Number(kpis.avg_delivery_minutes || 0).toFixed(0)} min`}
        />
        <KpiCard
          icon={Package}
          label="Concentración top 3"
          value={`${Number(kpis.top3_share || 0).toFixed(1)}%`}
          hint="De las ventas de productos"
        />
        <KpiCard
          icon={CalendarClock}
          label="Hora pico"
          value={kpis.peak_hour === null ? "—" : `${String(kpis.peak_hour).padStart(2, "0")}:00`}
        />
        <KpiCard icon={CalendarClock} label="Día pico" value={kpis.peak_day === null ? "—" : DOW[kpis.peak_day]} />
        <KpiCard
          icon={Package}
          label="Productos sin venta"
          value={kpis.unsold_products}
          hint="Disponibles sin pedidos en el periodo"
          tone={kpis.unsold_products ? "amber" : "default"}
        />
        <KpiCard
          icon={Wallet}
          label="Pedidos perdidos"
          value={kpis.lost_orders}
          hint={`${formatPrice(kpis.lost_sales)} no cobrados`}
          tone={kpis.lost_orders ? "amber" : "default"}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Demanda por hora">
          <Bars items={hourItems} />
        </Panel>
        <Panel title="Demanda por día">
          <Bars items={dayItems} />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title="Productos más vendidos" className="xl:col-span-7">
          {data.products.length ? (
            <ul className="list-none p-0 m-0 divide-y divide-ate-border">
              {data.products.map((product) => (
                <li key={`${product.product_id}-${product.name}`} className="py-2">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-ate-xs font-semibold text-ate-text-primary truncate">
                      {product.name}
                    </span>
                    <span className="text-ate-2xs text-ate-text-hint">{Number(product.units)} u.</span>
                    <span className="text-ate-xs font-semibold text-ate-text-primary">
                      {formatPrice(product.revenue)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-1.5 rounded-full bg-ate-bg-badge overflow-hidden">
                      <div
                        className="h-full bg-ate-ink"
                        style={{ width: `${Math.min(Number(product.share) || 0, 100)}%` }}
                      />
                    </div>
                    <span className="text-ate-3xs text-ate-text-hint w-10 text-right">
                      {Number(product.share).toFixed(1)}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ate-xs text-ate-text-hint m-0 py-6 text-center">Sin productos vendidos.</p>
          )}
        </Panel>

        <div className="xl:col-span-5 space-y-4">
          <Panel title="Zonas con más pedidos">
            {data.zones.length ? (
              <ul className="list-none p-0 m-0 divide-y divide-ate-border">
                {data.zones.map((zone) => (
                  <li key={zone.zone} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1 text-ate-xs text-ate-text-primary truncate">
                      {zone.zone}
                    </span>
                    <span className="text-ate-2xs text-ate-text-hint">{zone.orders} pedidos</span>
                    <span className="text-ate-xs font-semibold text-ate-text-primary">
                      {formatPrice(zone.sales)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ate-xs text-ate-text-hint m-0 py-4 text-center">Sin datos de zonas.</p>
            )}
          </Panel>

          <Panel title="Motivos de pedidos perdidos">
            {data.lost.reasons.length ? (
              <ul className="list-none p-0 m-0 divide-y divide-ate-border">
                {data.lost.reasons.map((reason) => (
                  <li key={reason.reason} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1 text-ate-xs text-ate-text-secondary truncate">
                      {reason.reason}
                    </span>
                    <span className="text-ate-xs font-semibold text-ate-text-primary">{reason.total}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ate-xs text-ate-text-hint m-0 py-4 text-center">Sin pedidos perdidos.</p>
            )}
          </Panel>
        </div>
      </div>

      {data.unsold_products.length > 0 && (
        <Panel title={`Productos sin venta en el periodo (${data.unsold_products.length})`}>
          <div className="flex flex-wrap gap-1.5">
            {data.unsold_products.map((product) => (
              <span
                key={product.id}
                className="rounded-ate-pill bg-ate-bg-badge px-2.5 py-1 text-ate-2xs text-ate-text-secondary"
                title={product.business_name}
              >
                {product.name}
              </span>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
};

const BusinessesTab = ({ query }) => {
  if (query.isLoading) return <LoadingBlock />;
  if (query.isError) {
    return <EmptyState title="No se pudo cargar el ROI por negocio" description={query.error?.message} />;
  }
  const data = query.data;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <p className="text-ate-xs text-ate-text-secondary m-0">
        Ventas atribuidas a la app + ventas externas registradas. La comisión de negocio es lo que la
        tienda paga a la plataforma en pedidos de tienda/pickup.
      </p>

      <Panel title="Rentabilidad por negocio">
        <div className="overflow-x-auto">
          <table className="w-full text-ate-2xs border-collapse min-w-[900px]">
            <thead>
              <tr className="text-left text-ate-text-hint">
                <th className="py-2 pr-3 font-semibold">Negocio</th>
                <th className="py-2 pr-3 font-semibold text-right">Ventas app</th>
                <th className="py-2 pr-3 font-semibold text-right">Externas</th>
                <th className="py-2 pr-3 font-semibold text-right">Total</th>
                <th className="py-2 pr-3 font-semibold text-right">Pedidos</th>
                <th className="py-2 pr-3 font-semibold text-right">Ticket</th>
                <th className="py-2 pr-3 font-semibold text-right">Ingreso plataforma</th>
                <th className="py-2 pr-3 font-semibold text-right">Comisión tienda</th>
                <th className="py-2 pr-3 font-semibold text-right">Tendencia</th>
                <th className="py-2 pr-3 font-semibold">Última venta</th>
                <th className="py-2 font-semibold">Salud</th>
              </tr>
            </thead>
            <tbody>
              {data.businesses.map((business) => {
                const health = HEALTH[business.health] || HEALTH.estable;
                return (
                  <tr key={business.id} className="border-t border-ate-border">
                    <td className="py-2 pr-3">
                      <Link
                        to="/super/negocios"
                        className="font-semibold text-ate-text-primary no-underline hover:underline"
                      >
                        {business.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-right">{formatPrice(business.app_sales)}</td>
                    <td className="py-2 pr-3 text-right">{formatPrice(business.external_revenue)}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatPrice(business.total_value)}</td>
                    <td className="py-2 pr-3 text-right">{business.orders}</td>
                    <td className="py-2 pr-3 text-right">{formatPrice(business.avg_ticket)}</td>
                    <td className="py-2 pr-3 text-right">{formatPrice(business.platform_revenue)}</td>
                    <td className="py-2 pr-3 text-right">{formatPrice(business.business_fees)}</td>
                    <td
                      className={`py-2 pr-3 text-right font-semibold ${
                        business.trend >= 0 ? "text-ate-green" : "text-ate-red"
                      }`}
                    >
                      {business.trend >= 0 ? "+" : ""}
                      {Number(business.trend).toFixed(1)}%
                    </td>
                    <td className="py-2 pr-3 text-ate-text-secondary">{formatDate(business.last_sale)}</td>
                    <td className={`py-2 font-semibold ${health.className}`}>{health.label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!data.businesses.length && (
          <p className="text-ate-xs text-ate-text-hint m-0 py-6 text-center">Sin negocios para mostrar.</p>
        )}
      </Panel>

      {data.unattributed_external.sales > 0 && (
        <p className="text-ate-2xs text-ate-amber m-0">
          Hay {data.unattributed_external.sales} ventas externas sin negocio por{" "}
          {formatPrice(data.unattributed_external.revenue)}. Asígnalas para incluirlas en el ROI de un
          negocio.
        </p>
      )}
    </div>
  );
};

const ValueTab = ({ query, onSaved, onError }) => {
  const [multiples, setMultiples] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (query.data?.multiples && !multiples) {
      setMultiples(query.data.multiples);
    }
  }, [query.data, multiples]);

  if (query.isLoading) return <LoadingBlock />;
  if (query.isError) {
    return <EmptyState title="No se pudo cargar la valoración" description={query.error?.message} />;
  }
  const data = query.data;
  if (!data) return null;
  const draft = multiples || data.multiples;

  const save = async () => {
    setSaving(true);
    try {
      await superSettingsService.update({
        valuation_revenue_multiple_low: Number(draft.revenue_low),
        valuation_revenue_multiple_high: Number(draft.revenue_high),
        valuation_gmv_multiple_low: Number(draft.gmv_low),
        valuation_gmv_multiple_high: Number(draft.gmv_high),
      });
      onSaved?.();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard
          icon={DollarSign}
          label="Ingreso anualizado"
          value={data.annualized_revenue}
          money
          growth={data.growth.revenue}
          hint={`Periodo de ${data.period.days} días`}
        />
        <KpiCard
          icon={ShoppingBag}
          label="GMV anualizado"
          value={data.annualized_gmv}
          money
          growth={data.growth.gmv}
        />
        <KpiCard icon={Percent} label="Take rate" value={`${Number(data.take_rate || 0).toFixed(1)}%`} />
        <KpiCard
          icon={Users}
          label="LTV proxy"
          value={data.ltv_proxy}
          money
          hint="Ticket × frecuencia × take rate"
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title="Rango de valor estimado" className="xl:col-span-7">
          <p className="text-ate-2xl font-bold text-ate-text-primary m-0">
            {formatPrice(data.range.low)} – {formatPrice(data.range.high)}
          </p>
          <div className="grid grid-cols-2 gap-3 mt-3 text-ate-xs">
            <div className="rounded-ate-lg bg-ate-bg-badge p-3">
              <p className="text-ate-2xs text-ate-text-hint m-0">Por ingreso anualizado</p>
              <p className="font-bold text-ate-text-primary m-0 mt-0.5">
                {formatPrice(data.revenue_range.low)} – {formatPrice(data.revenue_range.high)}
              </p>
            </div>
            <div className="rounded-ate-lg bg-ate-bg-badge p-3">
              <p className="text-ate-2xs text-ate-text-hint m-0">Por GMV anualizado</p>
              <p className="font-bold text-ate-text-primary m-0 mt-0.5">
                {formatPrice(data.gmv_range.low)} – {formatPrice(data.gmv_range.high)}
              </p>
            </div>
          </div>
          <p className="text-ate-2xs text-ate-text-hint m-0 mt-3">{data.disclaimer}</p>
        </Panel>

        <Panel title="Supuestos" className="xl:col-span-5">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-ate-2xs font-semibold text-ate-text-secondary">
              Múltiplo ingreso mín.
              <input
                type="number"
                min="0"
                step="0.1"
                value={draft.revenue_low}
                onChange={(event) =>
                  setMultiples({ ...draft, revenue_low: event.target.value })
                }
                className={`${inputClass} mt-1 w-full`}
              />
            </label>
            <label className="text-ate-2xs font-semibold text-ate-text-secondary">
              Múltiplo ingreso máx.
              <input
                type="number"
                min="0"
                step="0.1"
                value={draft.revenue_high}
                onChange={(event) =>
                  setMultiples({ ...draft, revenue_high: event.target.value })
                }
                className={`${inputClass} mt-1 w-full`}
              />
            </label>
            <label className="text-ate-2xs font-semibold text-ate-text-secondary">
              Múltiplo GMV mín.
              <input
                type="number"
                min="0"
                step="0.05"
                value={draft.gmv_low}
                onChange={(event) => setMultiples({ ...draft, gmv_low: event.target.value })}
                className={`${inputClass} mt-1 w-full`}
              />
            </label>
            <label className="text-ate-2xs font-semibold text-ate-text-secondary">
              Múltiplo GMV máx.
              <input
                type="number"
                min="0"
                step="0.05"
                value={draft.gmv_high}
                onChange={(event) => setMultiples({ ...draft, gmv_high: event.target.value })}
                className={`${inputClass} mt-1 w-full`}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="mt-3 w-full rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold py-2.5 disabled:opacity-50"
          >
            {saving ? "Guardando…" : "Guardar supuestos"}
          </button>
          <p className="text-ate-2xs text-ate-text-hint m-0 mt-2">
            Ajusta los múltiplos según el mercado. El rango se recalcula al guardar.
          </p>
        </Panel>
      </div>

      <Panel title="Métricas para conversación con mercado">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 text-ate-xs">
          <div>
            <p className="text-ate-text-hint m-0">Ventas app</p>
            <p className="font-bold text-ate-text-primary m-0">{formatPrice(data.kpis.app_sales)}</p>
          </div>
          <div>
            <p className="text-ate-text-hint m-0">Ingreso plataforma</p>
            <p className="font-bold text-ate-text-primary m-0">{formatPrice(data.kpis.platform_revenue)}</p>
          </div>
          <div>
            <p className="text-ate-text-hint m-0">Ventas externas</p>
            <p className="font-bold text-ate-text-primary m-0">{formatPrice(data.kpis.external_revenue)}</p>
          </div>
          <div>
            <p className="text-ate-text-hint m-0">Clientes</p>
            <p className="font-bold text-ate-text-primary m-0">{data.kpis.customers}</p>
          </div>
        </div>
      </Panel>
    </div>
  );
};

export { IntelligencePage };
export default IntelligencePage;
