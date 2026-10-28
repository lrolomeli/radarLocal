import { useState, lazy, Suspense } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { adminService } from "../../services/adminService.js";
import { addressService } from "../../services/addressService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import AddressFields from "../../shared/AddressFields.jsx";
import AddressSearch from "../../shared/AddressSearch.jsx";
import { BUSINESS_ADDRESS_FIELDS } from "../../utils/addressFields.js";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const LocationPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const initialAddress = {
    street: "",
    ext_num: "",
    colonia: "",
    city: "",
    zip: "",
    ...(business.address || {}),
  };
  const [address, setAddress] = useState(initialAddress);
  const [baseline, setBaseline] = useState(initialAddress);
  const [colonias, setColonias] = useState([]);
  const [cpLoading, setCpLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState(
    business.address?.latitude && business.address?.longitude
      ? [Number(business.address.latitude), Number(business.address.longitude)]
      : null
  );
  const [geoLoading, setGeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pinEditing, setPinEditing] = useState(false);

  const hasChanges = JSON.stringify(address) !== JSON.stringify(baseline);

  const hasPin = Boolean(
    address.latitude !== null &&
      address.latitude !== "" &&
      address.longitude !== null &&
      address.longitude !== "" &&
      Number.isFinite(Number(address.latitude)) &&
      Number.isFinite(Number(address.longitude))
  );

  const setAddressField = (key, value) => setAddress((a) => ({ ...a, [key]: value }));

  const handleSearchSelect = (fields) => {
    setAddress((a) => ({ ...a, ...fields }));
    if (fields.latitude && fields.longitude) setMapCenter([fields.latitude, fields.longitude]);
  };

  const lookupZipCode = async (cp) => {
    if (!/^\d{5}$/.test(cp || "")) return;
    setCpLoading(true);
    try {
      const res = await addressService.lookupCp(cp);
      const postcodes = res?.data?.postcodes || [];
      if (!postcodes.length) throw new Error("no postcodes");
      const first = postcodes[0];
      setAddress((a) => ({
        ...a,
        city: first.d_ciudad || first.d_mnpio || a.city,
        colonia: "",
      }));
      const names = [...new Set(postcodes.map((p) => p.d_asenta).filter(Boolean))];
      setColonias(names);
      if (names.length === 1) setAddressField("colonia", names[0]);
    } catch {
      setColonias([]);
      push("Código postal no encontrado", "error");
    } finally {
      setCpLoading(false);
    }
  };

  const useGeoLocation = () => {
    if (!navigator.geolocation) return push("Tu navegador no soporta geolocalización", "error");
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setAddress((a) => ({ ...a, latitude, longitude }));
        setMapCenter([latitude, longitude]);
        setGeoLoading(false);
      },
      () => {
        push("No se pudo obtener tu ubicación", "error");
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const startPinEdit = () => {
    setPinEditing(true);
  };

  const finishPinEdit = () => {
    if (!hasPin) {
      push("Selecciona la ubicación del negocio en el mapa", "error");
      return;
    }
    setPinEditing(false);
  };

  const save = async () => {
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { address });
      setPinEditing(false);
      setBaseline(address);
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      push("Ubicación actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4 flex flex-col gap-3">
        <AddressSearch onSelect={handleSearchSelect} />
        <AddressFields
          values={address}
          onChange={setAddressField}
          colonias={colonias}
          cpLoading={cpLoading}
          onLookupZip={lookupZipCode}
          onSelectColonia={(name) => setAddressField("colonia", name)}
          fields={BUSINESS_ADDRESS_FIELDS}
          compact
        />
        <p className="text-ate-2xs text-ate-text-hint m-0">
          {pinEditing
            ? "Mueve el mapa hasta la ubicación del negocio. Luego toca “Listo”."
            : "El mapa está bloqueado para evitar moverlo sin querer. Toca “Editar pin” para ajustar la ubicación."}
        </p>
        <Suspense
          fallback={
            <div className="h-[220px] rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          }
        >
          <MapSection
            values={address}
            onChange={setAddressField}
            mapCenter={mapCenter}
            onMapCenterChange={setMapCenter}
            onUseGeoLocation={useGeoLocation}
            geoLoading={geoLoading}
            onError={(message) => push(message, "error")}
            pinLocked={!pinEditing}
            pinEditing={pinEditing}
            onEditPin={startPinEdit}
            onDoneEditPin={finishPinEdit}
            compact
          />
        </Suspense>
      </div>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default LocationPage;
