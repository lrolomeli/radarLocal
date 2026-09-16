import { useState, useRef, useEffect } from "react";
import { Search } from "lucide-react";
import { addressService } from "../services/addressService.js";

const DEBOUNCE_MS = 300;

const AddressSearch = ({ onSelect }) => {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const timerRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const search = async (q) => {
    if (!q.trim() || q.trim().length < 3) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const data = await addressService.geocode(q, 5);
      setResults(data?.results || []);
      setOpen(true);
    } catch {
      setResults([]);
    }
    setLoading(false);
  };

  const handleChange = (value) => {
    setQuery(value);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => search(value), DEBOUNCE_MS);
  };

  const handleSelect = (item) => {
    const a = item.address || {};
    onSelect({
      street: a.street || "",
      ext_num: a.ext_num || "",
      zip: a.zip || a.postcode || "",
      colonia: a.colonia || a.district || "",
      city: a.city || a.place || "",
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
    });
    setQuery(item.display_name || "");
    setOpen(false);
  };

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="w-full flex items-center gap-2 py-3 px-3.5 rounded-ate-md border-[1.5px] border-ate-border bg-ate-bg-input text-ate-sm font-semibold text-ate-text-secondary cursor-pointer select-none hover:border-ate-border-strong transition-colors"
      >
        <Search size={16} strokeWidth={2} />
        Buscar dirección
      </button>
    );
  }

  return (
    <div ref={wrapperRef} className="relative">
      <label className="font-semibold mb-1 block text-ate-xs text-ate-text-secondary">Buscar dirección</label>
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Ej. Av. Revolución 123, Guadalajara"
          className="w-full py-3 px-3.5 pr-10 rounded-ate-md border-[1.5px] border-ate-border text-ate-sm box-border outline-none bg-ate-bg-input text-ate-text-primary placeholder:text-ate-text-hint focus:border-ate-border-strong transition-colors"
          autoFocus
        />
        <button
          type="button"
          aria-label="Cerrar búsqueda"
          onClick={() => {
            setExpanded(false);
            setQuery("");
            setResults([]);
            setOpen(false);
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center bg-ate-bg-badge text-ate-text-secondary text-xs cursor-pointer select-none hover:bg-ate-border transition-colors border-none"
        >
          &#x2715;
        </button>
        {loading && (
          <span className="absolute right-10 top-1/2 -translate-y-1/2 text-ate-text-hint text-ate-sm">
            ...
          </span>
        )}
      </div>
      <p className="text-ate-xs text-ate-text-hint m-0 mt-1.5">
        Si no se encuentra tu dirección puedes agregarla manualmente
      </p>
      {open && results.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full bg-ate-bg-card border border-ate-border rounded-ate-md max-h-60 overflow-y-auto shadow-lg list-none p-0 m-0">
          {results.map((item) => (
            <li key={item.display_name}>
              <button
                type="button"
                onClick={() => handleSelect(item)}
                className="w-full text-left px-3.5 py-2.5 text-ate-sm text-ate-text-primary border-none bg-transparent cursor-pointer hover:bg-ate-bg-badge transition-colors"
              >
                {item.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AddressSearch;