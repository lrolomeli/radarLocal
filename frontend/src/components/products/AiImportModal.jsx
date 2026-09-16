import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, Camera, Trash2, AlertTriangle } from "lucide-react";
import { adminCatalogService } from "../../services/adminCatalogService.js";
import { productService } from "../../services/productService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const AiImportModal = ({ businessId, units, categories, onClose, onImported }) => {
  const { push } = useToast();
  const fileRef = useRef(null);
  const [text, setText] = useState("");
  const [detecting, setDetecting] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState(null);

  const { data: status } = useQuery({
    queryKey: ["admin", businessId, "ai-status"],
    queryFn: () => adminCatalogService.aiStatus(businessId),
  });

  const handleImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setDetecting(true);
    try {
      const result = await adminCatalogService.extractText(businessId, file);
      if (!result.detected || !result.text) {
        push("No se detectó texto legible en la imagen", "error");
      } else {
        setText((prev) => (prev ? `${prev}\n${result.text}` : result.text));
        push("Texto extraído", "success");
      }
    } catch (err) {
      push(err.message, "error");
    } finally {
      setDetecting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const analyze = async () => {
    if (!text.trim()) return push("Escribe o escanea una lista de productos", "error");
    setParsing(true);
    try {
      const result = await adminCatalogService.parseCatalog(businessId, text);
      if (!result.products?.length) {
        push("La IA no encontró productos en el texto", "error");
      } else {
        setProducts(result.products.map((p) => ({ ...p, price: p.price ?? "" })));
      }
    } catch (err) {
      push(err.message, "error");
    } finally {
      setParsing(false);
    }
  };

  const update = (index, key, value) => {
    setProducts((prev) => prev.map((p, i) => (i === index ? { ...p, [key]: value } : p)));
  };

  const remove = (index) => setProducts((prev) => prev.filter((_, i) => i !== index));

  const save = async () => {
    const list = products
      .map((p) => ({
        name: String(p.name || "").trim(),
        price: p.price === "" ? null : parseFloat(p.price),
        unit_key: p.unit_key || "pieces",
        category: p.category || "",
        description: p.description || "",
      }))
      .filter((p) => p.name && p.price !== null && !Number.isNaN(p.price) && p.price >= 0);

    if (!list.length) return push("No hay productos válidos para guardar", "error");
    setSaving(true);
    try {
      const result = await productService.bulk(businessId, { action: "create", products: list });
      push(`${result.count} productos agregados`, "success");
      onImported();
      onClose();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[650] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Importar con IA"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] flex flex-col"
      >
        <div className="p-4 border-b border-ate-border">
          <h2 className="text-ate-base font-bold text-ate-text-primary m-0 flex items-center gap-2">
            <Sparkles size={17} /> Importar con IA
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {status && !status.configured ? (
            <div className="rounded-ate-lg border border-ate-border bg-ate-bg-badge p-4 flex gap-3">
              <AlertTriangle size={18} className="text-ate-amber shrink-0 mt-0.5" />
              <p className="text-ate-xs text-ate-text-secondary m-0">
                La IA no está configurada en el servidor (falta <code>GEMINI_API_KEY</code>). Puedes
                seguir capturando productos manualmente o importarlos del catálogo global.
              </p>
            </div>
          ) : (
            <>
              {products === null ? (
                <>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={detecting}
                    className="w-full rounded-ate-lg border border-dashed border-ate-border bg-ate-bg-badge p-5 flex flex-col items-center gap-2 mb-3 disabled:opacity-50"
                  >
                    <Camera size={22} className="text-ate-text-hint" />
                    <span className="text-ate-xs font-semibold text-ate-text-primary">
                      {detecting ? "Leyendo imagen…" : "Escanear foto de la lista"}
                    </span>
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleImage} className="hidden" />

                  <label className="block">
                    <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                      …o pega el texto de tu lista
                    </span>
                    <textarea
                      className={`${inputClass} h-40 py-2 resize-none`}
                      placeholder={"Ej.\nManzana roja 40/kg\n2 kg de naranja 25\nRefresco 600ml 18"}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <ul className="list-none p-0 m-0 space-y-2">
                  {products.map((p, index) => (
                    <li key={index} className="rounded-ate-lg border border-ate-border p-2.5 flex gap-2 items-center">
                      <div className="flex-1 min-w-0">
                        <input
                          className={`${inputClass} h-9 mb-1.5`}
                          value={p.name}
                          onChange={(e) => update(index, "name", e.target.value)}
                        />
                        <div className="flex gap-1.5">
                          <input
                            className={`${inputClass} h-9 w-24`}
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="Precio"
                            value={p.price}
                            onChange={(e) => update(index, "price", e.target.value)}
                          />
                          <select
                            className={`${inputClass} h-9 flex-1`}
                            value={p.unit_key}
                            onChange={(e) => update(index, "unit_key", e.target.value)}
                          >
                            {units.map((u) => (
                              <option key={u.key} value={u.key}>
                                {u.name}
                              </option>
                            ))}
                          </select>
                          <input
                            className={`${inputClass} h-9 w-24`}
                            placeholder="Categoría"
                            list="ai-categories"
                            value={p.category}
                            onChange={(e) => update(index, "category", e.target.value)}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        aria-label={`Quitar ${p.name}`}
                        className="text-ate-red bg-transparent border-none cursor-pointer p-1"
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                  <datalist id="ai-categories">
                    {categories.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </ul>
              )}
            </>
          )}
        </div>

        <div className="p-4 border-t border-ate-border flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Cancelar
          </button>
          {products === null ? (
            <button
              type="button"
              onClick={analyze}
              disabled={parsing || !text.trim()}
              className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Sparkles size={15} /> {parsing ? "Analizando…" : "Analizar"}
            </button>
          ) : (
            <button
              type="button"
              onClick={save}
              disabled={saving || !products.length}
              className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold disabled:opacity-50"
            >
              {saving ? "Guardando…" : `Agregar ${products.length}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AiImportModal;
