import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Check, MapPin, Search, Store } from "lucide-react";
import TextField from "../../ui/TextField.jsx";
import { marketService } from "../../services/marketService.js";

const BusinessPicker = ({ value, onChange }) => {
  const [query, setQuery] = useState("");

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["market", "businesses", query],
    queryFn: () => marketService.searchBusinesses(query),
    staleTime: 30_000,
  });

  if (value) {
    return (
      <div className="rounded-ate-lg border border-ate-border bg-ate-bg-card p-3">
        <div className="flex items-start gap-2">
          <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-primary">
            <Store size={16} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="m-0 text-ate-sm font-semibold text-ate-text-primary truncate">
              {value.name}
              {value.verified && (
                <BadgeCheck
                  size={13}
                  className="inline-block ml-1 text-ate-green align-[-2px]"
                  aria-label="Negocio verificado"
                />
              )}
            </p>
            <p className="m-0 text-ate-2xs text-ate-text-hint truncate">
              {[value.category, value.neighborhood].filter(Boolean).join(" · ") || "Negocio"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="shrink-0 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-1.5 text-ate-2xs font-bold text-ate-text-secondary"
          >
            Cambiar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <TextField
        label="Negocio"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Busca la tienda o negocio"
        autoComplete="off"
        aria-label="Buscar negocio"
      />

      <p className="m-0 text-ate-2xs text-ate-text-hint">
        Solo puedes elegir negocios que ya existen en Aytencargo.
      </p>

      {isLoading ? (
        <div className="h-14 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      ) : results.length ? (
        <ul className="list-none p-0 m-0 space-y-1 max-h-64 overflow-y-auto">
          {results.map((business) => (
            <li key={business.id}>
              <button
                type="button"
                onClick={() => onChange(business)}
                className="w-full flex items-center gap-2 rounded-ate-lg border border-ate-border bg-ate-bg-card p-2.5 text-left"
              >
                <span className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-primary">
                  <Store size={14} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                    {business.name}
                    {business.verified && (
                      <BadgeCheck
                        size={12}
                        className="inline-block ml-1 text-ate-green align-[-2px]"
                        aria-label="Negocio verificado"
                      />
                    )}
                  </span>
                  <span className="flex items-center gap-1 text-ate-2xs text-ate-text-hint truncate">
                    {business.neighborhood && (
                      <>
                        <MapPin size={10} /> {business.neighborhood}
                      </>
                    )}
                    {business.category && (
                      <span>{business.neighborhood ? " · " : ""}{business.category}</span>
                    )}
                  </span>
                </span>
                <Check size={14} className="shrink-0 text-ate-text-hint" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 rounded-ate-lg border border-ate-border bg-ate-bg-card p-3 text-ate-xs text-ate-text-secondary">
          <Search size={13} className="inline-block mr-1 align-[-2px]" />
          No encontramos ese negocio. Puedes agregarlo desde la sección de mapa o negocios.
        </p>
      )}
    </div>
  );
};

export default BusinessPicker;
