import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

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

const UrlPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [slug, setSlug] = useState(business.slug || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setError("");
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { slug });
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      push("URL actualizada", "success");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Slug (URL)</span>
          <input
            className={inputClass}
            value={slug}
            onChange={(e) => setSlug(slugify(e.target.value))}
            placeholder="mi-negocio"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            delivery.aytencargo.com/{slug || "slug"}
          </span>
        </label>
        {error && <p className="text-ate-sm text-ate-red mt-3 mb-0">{error}</p>}
      </div>

      <button
        type="button"
        onClick={save}
        disabled={saving || !slug}
        className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
      >
        {saving ? "Guardando…" : "Guardar cambios"}
      </button>
    </div>
  );
};

export default UrlPage;
