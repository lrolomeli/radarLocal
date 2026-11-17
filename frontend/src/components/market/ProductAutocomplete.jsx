import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import TextField from "../../ui/TextField.jsx";
import { marketService } from "../../services/marketService.js";

const ProductAutocomplete = ({ value, onChange, label = "Producto" }) => {
  const [open, setOpen] = useState(false);
  const term = String(value || "").trim();

  const { data: suggestions = [] } = useQuery({
    queryKey: ["market", "suggest", term],
    queryFn: () => marketService.suggest(term),
    enabled: term.length >= 2,
    staleTime: 30_000,
  });

  const showSuggestions = open && term.length >= 2 && suggestions.length > 0;

  return (
    <div className="relative">
      <TextField
        label={label}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder="Ej. Coca-Cola 600 ml"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showSuggestions}
      />

      {showSuggestions && (
        <ul
          className="absolute z-20 left-0 right-0 mt-1 list-none p-0 m-0 rounded-ate-lg border border-ate-border bg-ate-bg-card shadow-ate-modal overflow-hidden"
          role="listbox"
          aria-label="Sugerencias de productos"
        >
          {suggestions.map((suggestion) => (
            <li key={suggestion.product_key} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(suggestion.name);
                  setOpen(false);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-ate-bg-badge"
              >
                <span className="text-ate-sm text-ate-text-primary truncate">
                  {suggestion.name}
                </span>
                <span className="shrink-0 text-ate-2xs text-ate-text-hint">
                  {suggestion.count} {suggestion.count === 1 ? "registro" : "registros"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ProductAutocomplete;
