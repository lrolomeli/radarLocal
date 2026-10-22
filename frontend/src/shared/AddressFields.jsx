import { useEffect, useRef } from "react";
import TextField from "../ui/TextField.jsx";
import { ADDRESS_FIELDS } from "../utils/addressFields.js";

const AddressFields = ({
  values,
  onChange,
  colonias = [],
  cpLoading = false,
  onLookupZip,
  onSelectColonia,
  fields = ADDRESS_FIELDS,
  compact = false,
  renderStreet,
}) => {
  const variant = compact ? "sm" : "md";
  const lastZipRef = useRef("");

  useEffect(() => {
    const zip = values.zip || "";
    if (!onLookupZip || !/^\d{5}$/.test(zip)) {
      if (zip.length < 5) lastZipRef.current = "";
      return;
    }
    if (lastZipRef.current === zip) return;
    lastZipRef.current = zip;
    onLookupZip(zip);
  }, [values.zip, onLookupZip]);

  return (
    <div className="flex flex-col gap-2.5">
      {fields.map((f) => (
        <div key={f.key}>
          <label className="font-semibold mb-1 block text-ate-xs text-ate-text-secondary">
            {f.key === "colonia" && colonias.length > 0 ? "Selecciona una colonia:" : f.label}
            {f.key === "zip" && colonias.length > 0 && (
              <span className="text-ate-text-link font-normal ml-1">✓</span>
            )}
          </label>

          {f.key === "street" && renderStreet ? (
            renderStreet
          ) : f.key === "zip" && onLookupZip ? (
            <div className="flex gap-2">
              <div className="flex-1 w-0">
                <TextField
                  type={f.type || "text"}
                  variant={variant}
                  placeholder={f.placeholder}
                  maxLength={f.maxLength}
                  value={values[f.key] || ""}
                  onChange={(e) => onChange(f.key, e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => onLookupZip(values.zip)}
                disabled={cpLoading || !/^\d{5}$/.test(values.zip || "")}
                className="px-4 rounded-ate-md text-ate-sm font-semibold whitespace-nowrap select-none disabled:opacity-50 disabled:cursor-default cursor-pointer bg-ate-black text-ate-white hover:opacity-85 transition-colors border-none"
              >
                {cpLoading ? "..." : "Buscar"}
              </button>
            </div>
          ) : (
            <TextField
              type={f.type || "text"}
              variant={variant}
              placeholder={f.placeholder}
              maxLength={f.maxLength}
              multiline={f.multiline}
              rows={f.rows}
              value={values[f.key] || ""}
              onChange={(e) => onChange(f.key, e.target.value)}
            />
          )}

          {f.key === "colonia" && colonias.length > 0 && onSelectColonia && (
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {colonias.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSelectColonia(name)}
                  className={`px-3 py-1.5 rounded-ate-md border text-ate-xs font-medium cursor-pointer select-none transition-colors ${
                    values.colonia === name
                      ? "bg-ate-black text-ate-white border-ate-border-strong"
                      : "bg-ate-bg-input text-ate-text-secondary border-ate-border hover:bg-ate-bg-card"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default AddressFields;
