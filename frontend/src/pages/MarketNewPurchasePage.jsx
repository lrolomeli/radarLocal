import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Info, Navigation } from "lucide-react";
import { useToast } from "../contexts/ToastContext.jsx";
import { marketService } from "../services/marketService.js";
import BusinessPicker from "../components/market/BusinessPicker.jsx";
import ProductAutocomplete from "../components/market/ProductAutocomplete.jsx";
import TextField, { getInputClasses } from "../ui/TextField.jsx";
import { MARKET_CATEGORY_LABELS, todayInputValue } from "../utils/market.js";

const PROFILE_GATE_CODES = new Set([
  "phone_not_verified",
  "profile_incomplete",
  "account_too_new",
  "account_strikes",
]);

const MarketNewPurchasePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [business, setBusiness] = useState(null);
  const [productName, setProductName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [purchasedAt, setPurchasedAt] = useState(todayInputValue());
  const [notes, setNotes] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [coords, setCoords] = useState(null);
  const [geoError, setGeoError] = useState("");
  const [formError, setFormError] = useState(null);

  const prefillId = searchParams.get("negocio");

  const { data: prefillBusiness } = useQuery({
    queryKey: ["market", "business", prefillId],
    queryFn: () => marketService.business(prefillId),
    enabled: Boolean(prefillId),
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (prefillBusiness && !business) setBusiness(prefillBusiness);
  }, [prefillBusiness, business]);

  const { data: categories } = useQuery({
    queryKey: ["market", "categories"],
    queryFn: () => marketService.categories(),
    staleTime: Infinity,
  });

  const categoryOptions = categories?.length
    ? categories
    : Object.entries(MARKET_CATEGORY_LABELS).map(([key, label]) => ({ key, label }));

  const create = useMutation({
    mutationFn: (payload) => marketService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["market"] });
      push("Compra registrada. Gracias por ayudar a la comunidad.", "success");
      navigate("/mercado/mis-compras");
    },
    onError: (error) => setFormError({ message: error.message, code: error.code }),
  });

  const requestLocation = () => {
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("Tu navegador no permite compartir ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        setGeoError("No pudimos obtener tu ubicación. Puedes registrar sin check-in.");
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError(null);

    if (!business) {
      setFormError({ message: "Selecciona el negocio donde compraste." });
      return;
    }
    if (!productName.trim()) {
      setFormError({ message: "Escribe qué compraste." });
      return;
    }
    const priceNumber = Number(price);
    if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
      setFormError({ message: "Escribe un precio válido." });
      return;
    }

    const payload = {
      business_id: business.id,
      product_name: productName.trim(),
      price: priceNumber,
      category: category || null,
      quantity: quantity ? Number(quantity) : null,
      unit: unit.trim() || null,
      purchased_at: purchasedAt
        ? new Date(`${purchasedAt}T12:00:00`).toISOString()
        : undefined,
      notes: notes.trim(),
      is_anonymous: anonymous,
    };

    if (coords) {
      payload.latitude = coords.lat;
      payload.longitude = coords.lng;
    }

    create.mutate(payload);
  };

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">Registrar compra</h1>
        <p className="m-0 mt-1 text-ate-sm text-ate-text-secondary">
          Cuéntanos qué compraste y cuánto pagaste. Tu registro es público y ayuda a la comunidad.
        </p>
        <p className="m-0 mt-2 flex items-start gap-1.5 text-ate-2xs text-ate-text-hint">
          <Info size={12} className="shrink-0 mt-0.5" />
          Todavía no comparamos precios: primero juntamos información. Los negocios no editan estos
          datos.
        </p>
      </section>

      <form onSubmit={handleSubmit} className="space-y-4">
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
          <BusinessPicker value={business} onChange={setBusiness} />
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 space-y-3">
          <ProductAutocomplete value={productName} onChange={setProductName} />

          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Precio"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="10.00"
            />
            <TextField
              label="Fecha"
              type="date"
              max={todayInputValue()}
              value={purchasedAt}
              onChange={(event) => setPurchasedAt(event.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 col-span-3 sm:col-span-1">
              <span className="text-ate-xs font-semibold text-ate-text-secondary">Categoría</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={getInputClasses({ variant: "sm" })}
              >
                <option value="">Sin categoría</option>
                {categoryOptions.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <TextField
              label="Cantidad"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder="1"
            />

            <TextField
              label="Unidad"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              placeholder="pieza, ml, kg"
              maxLength={20}
            />
          </div>

          <TextField
            label="Nota (opcional)"
            multiline
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ej. estaba en oferta, era la presentación de 600 ml…"
            maxLength={500}
          />
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="m-0 text-ate-sm font-semibold text-ate-text-primary">Check-in</p>
              <p className="m-0 text-ate-2xs text-ate-text-hint">
                Opcional. Ayuda a dar más confianza al registro.
              </p>
            </div>
            <button
              type="button"
              onClick={requestLocation}
              className="ue-touch-target inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary"
            >
              <Navigation size={14} /> {coords ? "Actualizar" : "Usar mi ubicación"}
            </button>
          </div>
          {coords && (
            <p className="m-0 mt-2 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-green">
              <Check size={12} /> Check-in listo
            </p>
          )}
          {geoError && (
            <p className="m-0 mt-2 inline-flex items-start gap-1 text-ate-2xs text-ate-amber">
              <AlertTriangle size={12} className="shrink-0 mt-0.5" /> {geoError}
            </p>
          )}
        </section>

        <label className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(event) => setAnonymous(event.target.checked)}
            className="mt-0.5"
          />
          <span className="text-ate-xs text-ate-text-secondary">
            Registrar como anónimo
            <span className="block text-ate-2xs text-ate-text-hint">
              Tu nombre no aparecerá en el feed público.
            </span>
          </span>
        </label>

        {formError?.message && (
          <div className="rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 text-ate-xs text-ate-red">
            <p className="m-0 font-semibold">{formError.message}</p>
            {PROFILE_GATE_CODES.has(formError.code) && (
              <Link to="/cuenta" className="mt-1 inline-block font-bold underline">
                Revisar mi cuenta
              </Link>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <Link
            to="/mercado"
            className="flex-1 ue-touch-target inline-flex items-center justify-center rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold no-underline"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={create.isPending}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
          >
            {create.isPending ? "Guardando…" : "Registrar compra"}
          </button>
        </div>
      </form>
    </main>
  );
};

export default MarketNewPurchasePage;
