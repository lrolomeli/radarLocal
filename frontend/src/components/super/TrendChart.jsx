import { formatPrice } from "../../utils/units.js";

const labelFor = (bucket) => {
  if (!bucket) return "";
  const date = new Date(`${bucket}T00:00:00`);
  if (Number.isNaN(date.getTime())) return bucket;
  return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short" }).format(date);
};

const TrendChart = ({ series = [], height = 180 }) => {
  if (!series.length) {
    return (
      <p className="text-ate-xs text-ate-text-hint m-0 py-10 text-center">
        No hay datos en el periodo seleccionado.
      </p>
    );
  }

  const max = Math.max(
    ...series.map((item) => Number(item.app_sales) + Number(item.external_revenue)),
    1
  );

  return (
    <div>
      <div className="flex items-center gap-3 mb-2">
        <span className="inline-flex items-center gap-1.5 text-ate-2xs text-ate-text-secondary">
          <span className="h-2.5 w-2.5 rounded-sm bg-ate-ink" aria-hidden="true" /> Ventas app
        </span>
        <span className="inline-flex items-center gap-1.5 text-ate-2xs text-ate-text-secondary">
          <span className="h-2.5 w-2.5 rounded-sm bg-ate-amber" aria-hidden="true" /> Ventas externas
        </span>
      </div>
      <div className="flex items-end gap-1 border-b border-ate-border" style={{ height }}>
        {series.map((item) => {
          const appHeight = (Number(item.app_sales) / max) * 100;
          const externalHeight = (Number(item.external_revenue) / max) * 100;
          return (
            <div
              key={item.bucket}
              className="flex-1 min-w-0 flex items-end gap-0.5"
              title={`${labelFor(item.bucket)} · app ${formatPrice(item.app_sales)} · externas ${formatPrice(item.external_revenue)}`}
            >
              <div
                className="flex-1 bg-ate-ink rounded-t-sm"
                style={{ height: `${Math.max(appHeight, item.app_sales > 0 ? 2 : 0)}%` }}
              />
              <div
                className="flex-1 bg-ate-amber rounded-t-sm"
                style={{
                  height: `${Math.max(externalHeight, item.external_revenue > 0 ? 2 : 0)}%`,
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-ate-3xs text-ate-text-hint mt-1.5">
        <span>{labelFor(series[0].bucket)}</span>
        <span>{labelFor(series[series.length - 1].bucket)}</span>
      </div>
    </div>
  );
};

export { TrendChart };
export default TrendChart;
