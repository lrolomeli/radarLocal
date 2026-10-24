import { BookOpen, Download, X } from "lucide-react";
import Sheet from "../../ui/Sheet.jsx";

const BusinessMenuModal = ({ business, images, onClose }) => {
  return (
    <Sheet
      open
      onClose={onClose}
      label={`Menú de ${business.name}`}
      zIndex={700}
      panelClassName="flex max-h-[92vh] flex-col p-0"
    >
      <div className="flex items-start gap-3 border-b border-ate-border px-4 py-3">
        <BookOpen size={18} className="mt-0.5 shrink-0 text-ate-text-primary" />
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-ate-base font-bold text-ate-text-primary">Menú</h2>
          <p className="m-0 mt-0.5 text-ate-2xs text-ate-text-hint">
            {business.name} · {images.length} {images.length === 1 ? "página" : "páginas"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú"
          className="grid h-11 w-11 ue-touch-target shrink-0 place-items-center rounded-full bg-ate-bg-badge text-ate-text-secondary"
        >
          <X size={16} />
        </button>
      </div>

      <div className="overflow-y-auto">
        {images.map((image, index) => (
          <section
            key={image.id}
            className="border-b border-ate-border px-4 py-4 last:border-b-0"
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-ate-2xs font-semibold text-ate-text-secondary">
                Página {index + 1} de {images.length}
              </span>
              <a
                href={image.image}
                download={`menu-${business.slug}-${index + 1}.webp`}
                className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-semibold text-white no-underline"
              >
                <Download size={14} /> Descargar
              </a>
            </div>
            <img
              src={image.image}
              alt={`Menú de ${business.name}, página ${index + 1} de ${images.length}`}
              className="block h-auto w-full rounded-ate-lg border border-ate-border bg-ate-bg-badge"
              loading="lazy"
              decoding="async"
            />
          </section>
        ))}
      </div>
    </Sheet>
  );
};

export default BusinessMenuModal;
