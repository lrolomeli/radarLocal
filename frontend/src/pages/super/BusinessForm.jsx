import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useBack } from "../../hooks/useBack.js";
import { BUSINESS_CATEGORIES } from "../../utils/businessCategories.js";

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const slugify = (value) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);

const EMPTY = { name: "", slug: "", description: "", category: "", delivery_time_estimate: "" };

const BusinessForm = () => {
  const navigate = useNavigate();
  const goBack = useBack();
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("El nombre es requerido");
    if (!/^[a-z0-9][a-z0-9-]{1,49}$/.test(form.slug)) {
      return setError("El slug solo puede tener minúsculas, números y guiones");
    }
    setSaving(true);
    try {
      const business = await businessService.create({
        name: form.name.trim(),
        slug: form.slug,
        description: form.description,
        category: form.category || null,
        delivery_time_estimate: form.delivery_time_estimate,
      });
      push("Negocio creado", "success");
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      await refreshUser();
      navigate(`/admin/${business.id}/marca`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="pb-24">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0 mb-4"
      >
        <ChevronLeft size={16} /> Volver
      </button>

      <h2 className="text-ate-lg font-bold text-ate-text-primary mb-1">Nuevo negocio</h2>
      <p className="text-ate-xs text-ate-text-hint mb-4">
        Al crear el negocio te llevaremos a su panel para completar ubicación, horarios, envíos e imágenes.
      </p>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4 flex flex-col gap-4">
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Nombre *</span>
          <input
            className={inputClass}
            value={form.name}
            onChange={(e) => {
              const value = e.target.value;
              setForm((f) => ({
                ...f,
                name: value,
                slug: f.slug === "" || f.slug === slugify(f.name) ? slugify(value) : f.slug,
              }));
            }}
            placeholder="Ej. Frutería Don Pedro"
          />
        </label>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Slug (URL) *</span>
          <input
            className={inputClass}
            value={form.slug}
            onChange={(e) => setField("slug", slugify(e.target.value))}
            placeholder="fruteria-don-pedro"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            aytencargo.com/{form.slug || "slug"}
          </span>
        </label>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Descripción</span>
          <textarea
            className="w-full px-4 py-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong resize-y"
            rows={2}
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
            placeholder="Frutas y verduras frescas"
          />
        </label>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Categoría</span>
          <select
            className={inputClass}
            value={form.category}
            onChange={(e) => setField("category", e.target.value)}
          >
            <option value="">Sin categoría</option>
            {BUSINESS_CATEGORIES.map((category) => (
              <option key={category.key} value={category.key}>
                {category.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Tiempo de entrega estimado
          </span>
          <input
            className={inputClass}
            type="text"
            maxLength={120}
            value={form.delivery_time_estimate}
            onChange={(e) => setField("delivery_time_estimate", e.target.value)}
            placeholder="Ej. 30-45 min"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Informativo: se muestra a los clientes al pedir.
          </span>
        </label>
      </section>

      {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
      >
        {saving ? "Creando…" : "Crear negocio"}
      </button>
    </form>
  );
};

export default BusinessForm;
