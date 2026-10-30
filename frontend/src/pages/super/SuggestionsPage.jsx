import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Search } from "lucide-react";
import { suggestionService } from "../../services/suggestionService.js";
import EmptyState from "../../ui/EmptyState.jsx";

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
};

const contactHref = (contact) => {
  const value = String(contact || "").trim();
  if (!value) return null;
  if (/^\S+@\S+\.\S+$/.test(value)) return `mailto:${value}`;
  const digits = value.replace(/\D/g, "");
  if (digits.length >= 10) return `tel:${digits}`;
  return null;
};

const SuggestionsPage = () => {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: suggestions, isLoading } = useQuery({
    queryKey: ["super", "suggestions", debounced],
    queryFn: () => suggestionService.list(debounced),
  });

  return (
    <div className="space-y-4">
      <p className="text-ate-xs text-ate-text-secondary m-0">
        Buzón de solo lectura. Aquí llegan las ideas que envían los usuarios desde la landing y la
        página Nosotros.
      </p>

      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint"
        />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por mensaje, nombre o contacto…"
          className="w-full h-11 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-28 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : !suggestions?.length ? (
        <EmptyState
          icon={MessageSquare}
          title={debounced ? "No hay sugerencias que coincidan." : "Aún no hay sugerencias."}
          description={
            debounced
              ? "Prueba con otra búsqueda."
              : "Cuando alguien envíe una idea desde la landing aparecerá aquí."
          }
        />
      ) : (
        <ul className="list-none p-0 m-0 space-y-2">
          {suggestions.map((suggestion) => {
            const href = contactHref(suggestion.contact);
            return (
              <li
                key={suggestion.id}
                className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-ate-sm font-bold text-ate-text-primary m-0">
                      {suggestion.name || "Anónimo"}
                    </p>
                    {suggestion.contact && (
                      <p className="text-ate-2xs text-ate-text-secondary m-0 mt-0.5 break-all">
                        {href ? (
                          <a href={href} className="text-ate-text-link underline">
                            {suggestion.contact}
                          </a>
                        ) : (
                          suggestion.contact
                        )}
                      </p>
                    )}
                  </div>
                  <time
                    dateTime={suggestion.created_at}
                    className="shrink-0 text-ate-2xs text-ate-text-hint"
                  >
                    {formatDate(suggestion.created_at)}
                  </time>
                </div>
                <p className="text-ate-sm text-ate-text-secondary mt-2 mb-0 whitespace-pre-wrap break-words">
                  {suggestion.message}
                </p>
                {suggestion.user_id && (
                  <p className="text-ate-2xs text-ate-text-hint m-0 mt-2">
                    Enviada con una cuenta
                    {suggestion.account_email ? ` · ${suggestion.account_email}` : ""}
                    {suggestion.account_phone ? ` · ${suggestion.account_phone}` : ""}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default SuggestionsPage;
