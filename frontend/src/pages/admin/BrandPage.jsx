import { useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import { BUSINESS_CATEGORIES } from "../../utils/businessCategories.js";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const BrandPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const logoRef = useRef(null);
  const bannerRef = useRef(null);

  const [name, setName] = useState(business.name);
  const [description, setDescription] = useState(business.description || "");
  const [category, setCategory] = useState(business.category || "");
  const [active, setActive] = useState(business.active !== false);
  const [logo, setLogo] = useState(business.logo || "");
  const [banner, setBanner] = useState(business.banner || "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });

  const upload = async (type, file) => {
    if (!file) return;
    setUploading(type);
    try {
      const result =
        type === "logo"
          ? await adminService.uploadLogo(business.id, file)
          : await adminService.uploadBanner(business.id, file);
      if (type === "logo") setLogo(result.url);
      else setBanner(result.url);
      refresh();
      push("Imagen actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setUploading("");
    }
  };

  const save = async () => {
    if (!name.trim()) return push("El nombre es requerido", "error");
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, {
        name: name.trim(),
        description,
        category: category || null,
        active,
      });
      refresh();
      push("Marca actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <button
        type="button"
        onClick={() => bannerRef.current?.click()}
        className="relative block w-full h-32 rounded-ate-lg overflow-hidden border border-dashed border-ate-border bg-ate-bg-badge"
        aria-label="Subir banner"
      >
        {banner ? (
          <img src={banner} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="grid place-items-center h-full text-ate-text-hint">
            <ImagePlus size={22} />
          </span>
        )}
        {uploading === "banner" && (
          <span className="absolute inset-0 grid place-items-center bg-black/40 text-white text-ate-xs">
            Subiendo…
          </span>
        )}
      </button>
      <input
        ref={bannerRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => upload("banner", e.target.files?.[0])}
      />
      <p className="text-ate-2xs text-ate-text-hint mt-1.5 mb-4">
        Banner (se muestra en la página del negocio; cualquier resolución, se optimiza)
      </p>

      <div className="flex items-center gap-4 mb-5">
        <button
          type="button"
          onClick={() => logoRef.current?.click()}
          className="relative grid place-items-center w-20 h-20 shrink-0 rounded-full overflow-hidden border border-dashed border-ate-border"
          aria-label="Subir logo"
        >
          <BusinessLogo
            logo={logo}
            className="w-full h-full"
            iconSize={20}
            iconClassName="text-ate-text-hint"
          />
          {uploading === "logo" && (
            <span className="absolute inset-0 grid place-items-center bg-black/40 text-white text-ate-2xs">
              …
            </span>
          )}
        </button>
        <input
          ref={logoRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => upload("logo", e.target.files?.[0])}
        />
        <div>
          <span className="block text-ate-sm font-semibold text-ate-text-primary">Logo</span>
          <span className="block text-ate-2xs text-ate-text-hint">
            Toca para {logo ? "cambiar" : "subir"} el logo del negocio (cualquier resolución, se optimiza).
          </span>
        </div>
      </div>

      <label className="block mb-4">
        <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Nombre</span>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      <label className="block mb-5">
        <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Descripción</span>
        <textarea
          className={`${inputClass} h-24 py-2 resize-none`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Cuéntale a tus clientes qué ofreces…"
        />
      </label>

      <label className="block mb-4">
        <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Categoría</span>
        <select
          className={inputClass}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Sin categoría</option>
          {BUSINESS_CATEGORIES.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center justify-between mb-5">
        <span className="text-ate-sm font-semibold text-ate-text-primary">Negocio activo</span>
        <Toggle active={active} onToggle={setActive} label="Negocio activo" />
      </div>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
      >
        {saving ? "Guardando…" : "Guardar cambios"}
      </button>
    </div>
  );
};

export default BrandPage;
