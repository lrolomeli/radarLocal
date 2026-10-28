import { useState } from "react";
import { Clock, MapPin, Phone, Store } from "lucide-react";
import { nearestOffice } from "../../utils/offices.js";

const mapUrl = (office) =>
  office.latitude != null && office.longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${office.latitude},${office.longitude}`
    : null;

const OfficeDetails = ({ office, distanceKm }) => {
  const url = mapUrl(office);
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-ate-xs font-semibold text-ate-text-primary">{office.name}</span>
        {distanceKm != null && (
          <span className="text-ate-2xs text-ate-text-hint">a {distanceKm.toFixed(1)} km</span>
        )}
      </div>
      <p className="text-ate-2xs text-ate-text-secondary m-0 mt-0.5 flex items-start gap-1">
        <MapPin size={12} className="mt-0.5 shrink-0" />
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="text-ate-text-link font-semibold no-underline"
          >
            {office.address || "Ver ubicación en el mapa"}
          </a>
        ) : (
          office.address
        )}
      </p>
      {office.phone && (
        <a
          href={`tel:${office.phone}`}
          className="text-ate-2xs text-ate-text-link no-underline mt-0.5 inline-flex items-center gap-1"
        >
          <Phone size={11} /> {office.phone}
        </a>
      )}
      {office.hours && (
        <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5 flex items-center gap-1">
          <Clock size={11} /> {office.hours}
        </p>
      )}
    </div>
  );
};

const OfficeInfo = ({ offices = [], baseLatitude, baseLongitude }) => {
  const [showAll, setShowAll] = useState(false);
  if (!offices.length) return null;

  const nearest = nearestOffice(offices, baseLatitude, baseLongitude);
  const others = nearest
    ? offices.filter((office) => office.id !== nearest.office.id)
    : offices;

  return (
    <div className="rounded-ate-lg bg-ate-bg-badge p-2.5">
      <div className="flex items-start gap-1.5">
        <Store size={13} className="mt-0.5 shrink-0 text-ate-text-secondary" />
        <div className="flex-1 min-w-0">
          <p className="text-ate-2xs font-semibold text-ate-text-secondary m-0 mb-1">
            {nearest ? "Oficina más cercana" : "Oficinas de Aytencargo"}
          </p>
          {nearest ? (
            <OfficeDetails office={nearest.office} distanceKm={nearest.distance_km} />
          ) : (
            <div className="space-y-2">
              {others.map((office) => (
                <OfficeDetails key={office.id} office={office} />
              ))}
            </div>
          )}

          {nearest && others.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShowAll((value) => !value)}
                className="mt-1.5 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0"
              >
                {showAll ? "Ocultar otras oficinas" : `Ver otras oficinas (${others.length})`}
              </button>
              {showAll && (
                <div className="space-y-2 mt-2 pt-2 border-t border-ate-border">
                  {others.map((office) => (
                    <OfficeDetails key={office.id} office={office} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default OfficeInfo;
