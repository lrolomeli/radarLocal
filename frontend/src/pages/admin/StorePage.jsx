import { useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Download,
  EyeOff,
  ImagePlus,
  Loader2,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { downloadImage } from "../../services/upload.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";

const MAX_MENU_PAGES = 20;
const MENU_QUERY_KEY = (businessId) => ["admin", businessId, "menu"];

const StorePage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const menuFileRef = useRef(null);

  const published = business.active !== false;
  const publicationPending = published === false && Boolean(business.publication_requested_at);
  const [paused, setPaused] = useState(business.orders_paused === true);
  const [saving, setSaving] = useState(false);
  const [uploadingMenu, setUploadingMenu] = useState(false);
  const [workingId, setWorkingId] = useState(null);
  const [reordering, setReordering] = useState(false);

  const { data: menuImages = [], isLoading: loadingMenu } = useQuery({
    queryKey: MENU_QUERY_KEY(business.id),
    queryFn: () => adminService.listMenu(business.id),
  });

  const setMenuImages = (images) =>
    queryClient.setQueryData(MENU_QUERY_KEY(business.id), images);

  const setActive = async (active) => {
    const nextPaused = !active;
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { orders_paused: nextPaused });
      setPaused(nextPaused);
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      push(
        nextPaused
          ? "Tienda pausada: no recibirá pedidos"
          : "Tienda activa: ya recibe pedidos",
        "success"
      );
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
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Tienda</h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              {paused
                ? "No acepta pedidos. Tus clientes la ven como cerrada."
                : "Acepta pedidos según tu horario."}
            </p>
          </div>
          <Toggle
            active={!paused}
            onToggle={setActive}
            disabled={saving || !published}
            label="Tienda activa"
          />
        </div>

        <p className="text-ate-2xs text-ate-text-hint m-0 mt-3">
          Pausa tu tienda si sales de vacaciones o no puedes atender pedidos: sigue visible y
          volverá a recibir pedidos al reactivarla.
        </p>
      </div>

      {!published && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4">
          <EyeOff size={16} className="text-ate-text-hint shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            {publicationPending
              ? "Tu tienda está en revisión. Cuando Aytencargo la publique aparecerá en la plataforma y podrá recibir pedidos."
              : "Tu tienda no está publicada: no aparece en la plataforma ni acepta pedidos. Solicita la activación desde el aviso superior."}
          </p>
        </div>
      )}

      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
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
      </div>
    </div>
  );
};

export default StorePage;
