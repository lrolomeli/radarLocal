import { useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload, Download, LayoutGrid, Sparkles, FileSpreadsheet } from "lucide-react";
import { productService } from "../../services/productService.js";
import { categoryService } from "../../services/categoryService.js";
import { adminService } from "../../services/adminService.js";
import { downloadFile } from "../../services/upload.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import CatalogImportModal from "../../components/products/CatalogImportModal.jsx";
import AiImportModal from "../../components/products/AiImportModal.jsx";

const Card = ({ icon: Icon, title, description, children }) => (
  <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-3">
    <div className="flex items-start gap-3 mb-3">
      <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge">
        <Icon size={17} className="text-ate-text-secondary" />
      </span>
      <div>
        <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">{title}</h2>
        <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5">{description}</p>
      </div>
    </div>
    {children}
  </section>
);

const ImportPage = () => {
  const { business } = useOutletContext();
  const businessId = business.id;
  const queryClient = useQueryClient();
  const { push } = useToast();
  const fileRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showAi, setShowAi] = useState(false);

  const { data: units = [] } = useQuery({
    queryKey: ["admin", businessId, "units"],
    queryFn: () => adminService.units(businessId),
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["admin", businessId, "categories"],
    queryFn: () => categoryService.list(businessId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", businessId, "products"] });
    queryClient.invalidateQueries({ queryKey: ["admin", businessId, "categories"] });
    queryClient.invalidateQueries({ queryKey: ["admin", businessId, "catalog"] });
  };

  const importCsv = async (file) => {
    if (!file) return;
    setImporting(true);
    try {
      const result = await productService.importCsv(businessId, file);
      const errors = result.errors?.length ? ` (${result.errors.length} con error)` : "";
      push(`${result.created} creados, ${result.updated} actualizados${errors}`, "success", 5000);
      if (result.errors?.length) {
        console.warn("[CSV] errores:", result.errors);
      }
      refresh();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadFile(productService.csvPath(businessId), `productos-${business.slug}.csv`);
    } catch (err) {
      push(err.message, "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="pb-10">
      <Card
        icon={FileSpreadsheet}
        title="CSV"
        description="Columnas: name, category, price, unit, stock, description, sku, available, is_featured, image. La columna id actualiza productos existentes; stock vacío = ilimitado."
      >
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={importing}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            <Upload size={14} /> {importing ? "Importando…" : "Importar CSV"}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            <Download size={14} /> {exporting ? "Exportando…" : "Exportar CSV"}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => importCsv(e.target.files?.[0])}
        />
      </Card>

      <Card
        icon={LayoutGrid}
        title="Catálogo global"
        description="Explora las plantillas globales y trae los productos que quieras con tu propio precio."
      >
        <button
          type="button"
          onClick={() => setShowCatalog(true)}
          className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold"
        >
          Explorar catálogo
        </button>
      </Card>

      <Card
        icon={Sparkles}
        title="Importar con IA"
        description="Escanea una foto de tu lista de precios o pega el texto; la IA arma los productos por ti."
      >
        <button
          type="button"
          onClick={() => setShowAi(true)}
          className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold"
        >
          Abrir asistente
        </button>
      </Card>

      {showCatalog && (
        <CatalogImportModal
          businessId={businessId}
          units={units}
          onClose={() => setShowCatalog(false)}
          onImported={refresh}
        />
      )}

      {showAi && (
        <AiImportModal
          businessId={businessId}
          units={units}
          categories={categories}
          onClose={() => setShowAi(false)}
          onImported={refresh}
        />
      )}
    </div>
  );
};

export default ImportPage;
