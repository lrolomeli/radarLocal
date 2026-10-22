import { useEffect, useRef, useState } from "react";
import { APIProvider, useMapsLibrary } from "@vis.gl/react-google-maps";
import { Search } from "lucide-react";
import { GOOGLE_MAPS_API_KEY, JALISCO_BOUNDS } from "../config.js";

const DEBOUNCE_MS = 300;

const hasMapsKey = Boolean(
  GOOGLE_MAPS_API_KEY && !GOOGLE_MAPS_API_KEY.startsWith("CHANGE_ME")
);

const parseComponents = (components = []) => {
  const get = (type) =>
    components.find((c) => (c.types || []).includes(type))?.longText ||
    components.find((c) => (c.types || []).includes(type))?.long_name ||
    "";
  return {
    street: get("route"),
    ext_num: get("street_number"),
    zip: get("postal_code"),
    colonia: get("sublocality_level_1") || get("neighborhood"),
    city: get("locality") || get("administrative_area_level_2"),
  };
};

const AddressSearchInput = ({ value, onInputChange, onSelect, placeholder, disabled }) => {
  const places = useMapsLibrary("places");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const timerRef = useRef(null);
  const requestRef = useRef(0);
  const tokenRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  const search = async (query) => {
    if (!places || query.trim().length < 3) {
      setResults([]);
      return;
    }
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      if (!tokenRef.current) tokenRef.current = new places.AutocompleteSessionToken();
      const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: query,
        includedRegionCodes: ["mx"],
        locationRestriction: JALISCO_BOUNDS,
        language: "es-MX",
        sessionToken: tokenRef.current,
      });
      if (requestId !== requestRef.current) return;
      setResults((suggestions || []).map((s) => s.placePrediction).filter(Boolean));
      setOpen(true);
    } catch {
      if (requestId !== requestRef.current) return;
      setResults([]);
      setError("No se pudieron cargar las sugerencias. Puedes escribir tu dirección manualmente.");
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  };

  const handleChange = (next) => {
    onInputChange?.(next);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => search(next), DEBOUNCE_MS);
  };

  const handleSelect = async (prediction) => {
    setOpen(false);
    setLoading(true);
    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ["addressComponents", "location", "formattedAddress", "displayName"],
      });
      const parsed = parseComponents(place.addressComponents);
      const latitude = place.location?.lat?.() ?? place.location?.lat;
      const longitude = place.location?.lng?.() ?? place.location?.lng;
      onSelect?.({
        ...parsed,
        street: parsed.street || place.displayName || prediction.text?.text || "",
        latitude: Number.isFinite(latitude) ? latitude : undefined,
        longitude: Number.isFinite(longitude) ? longitude : undefined,
      });
      tokenRef.current = null;
    } catch {
      setError("No se pudo obtener el detalle de la dirección. Complétala manualmente.");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={value || ""}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={placeholder || "Ej. Av. Revolución 123"}
          className="w-full py-3 pl-9 pr-10 rounded-ate-md border-[1.5px] border-ate-border text-ate-sm box-border outline-none bg-ate-bg-input text-ate-text-primary placeholder:text-ate-text-hint focus:border-ate-border-strong transition-colors disabled:opacity-60"
          autoComplete="off"
          aria-label="Buscar calle y número"
          aria-autocomplete="list"
        />
        {loading && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-ate-text-hint text-ate-sm">
            ...
          </span>
        )}
      </div>
      {error && <p className="text-ate-2xs text-ate-text-hint m-0 mt-1">{error}</p>}
      {open && results.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full bg-ate-bg-card border border-ate-border rounded-ate-md max-h-60 overflow-y-auto shadow-lg list-none p-0 m-0">
          {results.map((prediction) => (
            <li key={prediction.placeId}>
              <button
                type="button"
                onClick={() => handleSelect(prediction)}
                className="w-full text-left px-3.5 py-2.5 text-ate-sm text-ate-text-primary border-none bg-transparent cursor-pointer hover:bg-ate-bg-badge transition-colors"
              >
                {prediction.text?.text || prediction.text || ""}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const AddressSearch = ({ value, onInputChange, onSelect, placeholder, disabled }) => {
  if (!hasMapsKey) {
    return (
      <div className="relative">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={value || ""}
          onChange={(e) => onInputChange?.(e.target.value)}
          disabled={disabled}
          placeholder={placeholder || "Ej. Av. Revolución 123"}
          className="w-full py-3 pl-9 pr-3 rounded-ate-md border-[1.5px] border-ate-border text-ate-sm box-border outline-none bg-ate-bg-input text-ate-text-primary placeholder:text-ate-text-hint focus:border-ate-border-strong transition-colors disabled:opacity-60"
          autoComplete="off"
          aria-label="Calle y número"
        />
      </div>
    );
  }

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={["places"]}>
      <AddressSearchInput
        value={value}
        onInputChange={onInputChange}
        onSelect={onSelect}
        placeholder={placeholder}
        disabled={disabled}
      />
    </APIProvider>
  );
};

export default AddressSearch;
