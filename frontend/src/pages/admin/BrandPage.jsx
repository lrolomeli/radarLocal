import { useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Download,
  ImagePlus,
  Loader2,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { downloadImage } from "../../services/upload.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import { BUSINESS_CATEGORIES } from "../../utils/businessCategories.js";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const MAX_MENU_PAGES = 20;
const MENU_QUERY_KEY = (businessId) => ["admin", businessId, "menu"];

const BrandPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const logoRef = useRef(null);
  const bannerRef = useRef(null);
  const menuFileRef = useRef(null);

  const initialBrand = {
    name: business.name || "",
    description: business.description || "",
    category: business.category || "",
  };
  const [name, setName] = useState(initialBrand.name);
  const [description, setDescription] = useState(initialBrand.description);
  const [category, setCategory] = useState(initialBrand.category);
  const [baseline, setBaseline] = useState(initialBrand);
  const [logo, setLogo] = useState(business.logo || "");
  const [banner, setBanner] = useState(business.banner || "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");
  const [uploadingMenu, setUploadingMenu] = useState(false);
  const [workingId, setWorkingId] = useState(null);
  const [reordering, setReordering] = useState(false);

  const hasChanges =
    JSON.stringify({ name, description, category }) !== JSON.stringify(baseline);

  const { data: menuImages = [], isLoading: loadingMenu } = useQuery({
    queryKey: MENU_QUERY_KEY(business.id),
    queryFn: () => adminService.listMenu(business.id),
  });

  const setMenuImages = (images) =>
    queryClient.setQueryData(MENU_QUERY_KEY(business.id), images);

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

  const download = async (type) => {
    const url = type === "logo" ? logo : banner;
    if (!url) return;
    try {
      await downloadImage(url, `${business.slug}-${type}`);
    } catch (err) {
      push(err.message, "error");
    }
  };

  const save = async () => {
    if (!name.trim()) return push("El nombre es requerido", "error");
    setSaving(true);
    try {
      const applied = {
        name: name.trim(),
        description,
        category: category || "",
      };
      await adminService.updateBusiness(business.id, {
        name: applied.name,
        description: applied.description,
        category: applied.category || null,
      });
      setName(applied.name);
      setDescription(applied.description);
      setCategory(applied.category);
      setBaseline(applied);
      refresh();
      push("Marca actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const uploadMenu = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    if (menuImages.length + files.length > MAX_MENU_PAGES) {
      return push(`El menú permite hasta ${MAX_MENU_PAGES} páginas`, "error");
    }

    setUploadingMenu(true);
    try {
      const updated = await adminService.uploadMenuImages(business.id, files);
      setMenuImages(updated);
      push(
        files.length === 1 ? "Página agregada al menú" : `${files.length} páginas agregadas al menú`,
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setUploadingMenu(false);
    }
  };

  const downloadMenuImage = async (image, index) => {
    try {
      await downloadImage(image.image, `${business.slug}-menu-${index + 1}`);
    } catch (err) {
      push(err.message, "error");
    }
  };

  const deleteMenuImage = async (image) => {
    if (!window.confirm("¿Eliminar esta página del menú?")) return;
    setWorkingId(image.id);
    try {
      const updated = await adminService.deleteMenuImage(business.id, image.id);
      setMenuImages(updated);
      push("Página eliminada del menú", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setWorkingId(null);
    }
  };

  const moveMenuImage = async (index, delta) => {
    const target = index + delta;
    if (reordering || target < 0 || target >= menuImages.length) return;

    const previous = menuImages;
    const next = [...menuImages];
    [next[index], next[target]] = [next[target], next[index]];
    setMenuImages(next);
    setReordering(true);

    try {
      const updated = await adminService.reorderMenu(
        business.id,
        next.map((image) => image.id)
      );
      setMenuImages(updated);
    } catch (err) {
      setMenuImages(previous);
      push(err.message, "error");
    } finally {
      setReordering(false);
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
          <img src={banner} alt="" className="w-full h-full object-cover"  decoding="async" />
        ) : (
          <span className="grid place-items-center h-full text-ate-text-hint">
            <ImagePlus size={24} />
          </span>
        )}
        {uploading === "banner" && (
          <span className="absolute inset-0 grid place-items-center bg-ate-overlay text-white text-ate-xs">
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
      <div className="flex items-center justify-between gap-3 mt-1.5 mb-4">
        <p className="text-ate-2xs text-ate-text-hint m-0">
          Banner (se muestra en la página del negocio; cualquier resolución, se optimiza)
        </p>
        {banner && (
          <button
            type="button"
            onClick={() => download("banner")}
            className="shrink-0 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none p-0 cursor-pointer ue-touch-target"
          >
            <Download size={14} /> Descargar
          </button>
        )}
      </div>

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
            <span className="absolute inset-0 grid place-items-center bg-ate-overlay text-white text-ate-2xs">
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
          {logo && (
            <button
              type="button"
              onClick={() => download("logo")}
              className="mt-1 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none p-0 cursor-pointer ue-touch-target"
            >
              <Download size={12} /> Descargar logo
            </button>
          )}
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

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Menú del negocio</h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              Sube una imagen por página. Tus clientes podrán consultarlo y descargar cada página.
            </p>
          </div>
          <span className="shrink-0 rounded-ate-pill bg-ate-bg-badge px-2 py-0.5 text-ate-2xs font-semibold text-ate-text-secondary">
            {menuImages.length}/{MAX_MENU_PAGES}
          </span>
        </div>

        <button
          type="button"
          onClick={() => menuFileRef.current?.click()}
          disabled={uploadingMenu || menuImages.length >= MAX_MENU_PAGES}
          className="mt-3 flex w-full ue-touch-target items-center justify-center gap-2 rounded-ate-lg border border-dashed border-ate-border bg-ate-bg-badge px-3 py-3 text-ate-xs font-semibold text-ate-text-secondary disabled:opacity-50"
        >
          {uploadingMenu ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
          {uploadingMenu ? "Subiendo páginas…" : "Subir páginas del menú"}
        </button>
        <input
          ref={menuFileRef}
          type="file"
          accept="image/*"
          multiple
          onChange={uploadMenu}
          className="hidden"
        />
        <p className="text-ate-2xs text-ate-text-hint m-0 mt-1.5">
          JPG, PNG o WebP. Se optimizan automáticamente.
        </p>

        {loadingMenu ? (
          <div className="mt-3 space-y-2">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-24 rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse"
              />
            ))}
          </div>
        ) : menuImages.length ? (
          <ul className="list-none p-0 m-0 mt-3 space-y-2">
            {menuImages.map((image, index) => (
              <li
                key={image.id}
                className="flex items-center gap-3 rounded-ate-lg border border-ate-border p-2"
              >
                <img
                  src={image.image}
                  alt=""
                  className="h-20 w-14 shrink-0 rounded-ate-md border border-ate-border object-cover object-top"
                  loading="lazy"
                  decoding="async"
                />
                <div className="flex-1 min-w-0">
                  <p className="m-0 text-ate-sm font-semibold text-ate-text-primary">
                    Página {index + 1}
                  </p>
                  <p className="m-0 text-ate-2xs text-ate-text-hint">
                    {index === 0 ? "Vista previa en tu tienda" : "Página del menú"}
                  </p>
                </div>
                <div className="shrink-0 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveMenuImage(index, -1)}
                    disabled={reordering || index === 0}
                    aria-label={`Subir página ${index + 1}`}
                    className="grid place-items-center w-10 h-10 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveMenuImage(index, 1)}
                    disabled={reordering || index === menuImages.length - 1}
                    aria-label={`Bajar página ${index + 1}`}
                    className="grid place-items-center w-10 h-10 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMenuImage(image, index)}
                    aria-label={`Descargar página ${index + 1}`}
                    className="grid place-items-center w-10 h-10 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary"
                  >
                    <Download size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMenuImage(image)}
                    disabled={workingId !== null}
                    aria-label={`Eliminar página ${index + 1}`}
                    className="grid place-items-center w-10 h-10 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-red disabled:opacity-30"
                  >
                    {workingId === image.id ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 rounded-ate-lg border border-ate-border bg-ate-bg-badge px-4 py-5 text-center">
            <UtensilsCrossed size={24} className="mx-auto mb-2 text-ate-text-hint" />
            <p className="text-ate-sm text-ate-text-secondary m-0">
              Todavía no has subido el menú.
            </p>
            <p className="text-ate-2xs text-ate-text-hint m-0 mt-1">
              Agrega al menos una página para que aparezca en tu tienda.
            </p>
          </div>
        )}
      </section>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default BrandPage;
