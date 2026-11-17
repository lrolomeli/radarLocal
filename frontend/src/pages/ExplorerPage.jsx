import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Check, Compass, MapPin, Plus, Star, Users } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useEffectiveLocation } from "../hooks/useEffectiveLocation.js";
import { placeService } from "../services/placeService.js";
import EmptyState from "../ui/EmptyState.jsx";
import { formatCount, rankLabel } from "../utils/market.js";

const STATUS_LABELS = {
  pending_confirmation: "Por confirmar",
  community: "Publicado · sin reclamar",
  active: "Publicado",
};

const getCoords = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Tu navegador no permite compartir ubicación"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () =>
        reject(
          new Error("No pudimos obtener tu ubicación. Activa el GPS y vuelve a intentarlo.")
        ),
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  });

const ExplorerPage = () => {
  const { user } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const { location } = useEffectiveLocation();
  const [confirmingId, setConfirmingId] = useState(null);

  const explorer = useQuery({
    queryKey: ["explorer", "me"],
    queryFn: () => placeService.explorer(),
  });
  const mine = useQuery({
    queryKey: ["places", "mine"],
    queryFn: () => placeService.mine(),
  });
  const pending = useQuery({
    queryKey: ["places", "pending", location?.lat, location?.lng],
    queryFn: () =>
      placeService.pendingNearby({
        lat: location.lat,
        lng: location.lng,
        radius: 5,
      }),
    enabled: Boolean(location?.lat && location?.lng),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["explorer"] });
    queryClient.invalidateQueries({ queryKey: ["places"] });
  };

  const confirm = useMutation({
    mutationFn: async (place) => {
      const coords = await getCoords();
      return placeService.confirm(place.id, coords);
    },
    onSuccess: (data) => {
      push(
        data?.published
          ? "¡Lugar publicado! Gracias por confirmar."
          : "Confirmación registrada. Gracias por ayudar.",
        "success"
      );
      invalidate();
    },
    onError: (error) => push(error.message, "error"),
  });

  const handleConfirm = (place) => {
    setConfirmingId(place.id);
    confirm.mutate(place, { onSettled: () => setConfirmingId(null) });
  };

  const profile = explorer.data;
  const progress = profile?.progress;
  const stats = profile?.stats || {};
  const places = mine.data || [];
  const pendingPlaces = pending.data || [];

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="grid place-items-center w-12 h-12 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-primary">
              <Compass size={22} />
            </span>
            <div className="min-w-0">
              <p className="m-0 text-ate-2xs uppercase tracking-wide text-ate-text-hint">
                Explorador
              </p>
              <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary truncate">
                {rankLabel(profile?.user?.rank) || "Novato"}
              </h1>
              <p className="m-0 text-ate-2xs text-ate-text-hint truncate">
                {profile?.user?.name || user?.first_name || "Tu cuenta"}
              </p>
            </div>
          </div>
          <Link
            to="/explorador/agregar"
            className="ue-touch-target inline-flex shrink-0 items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
          >
            <Plus size={14} /> Agregar lugar
          </Link>
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between text-ate-2xs text-ate-text-hint">
            <span>{formatCount(progress?.xp || 0)} XP</span>
            {progress?.next ? (
              <span>
                {progress.xpToNext} XP para {progress.next.name}
              </span>
            ) : (
              <span>Rango máximo</span>
            )}
          </div>
          <div className="mt-1 h-2 rounded-full bg-ate-bg-badge overflow-hidden">
            <div
              className="h-full rounded-full bg-ate-ink transition-all"
              style={{ width: `${Math.min(100, progress?.percent || 0)}%` }}
            />
          </div>
        </div>

        <dl className="grid grid-cols-4 gap-2 mt-3 m-0 text-center">
          {[
            ["Lugares", stats.places],
            ["Publicados", stats.published_places],
            ["Confirmaciones", stats.confirmations_received],
            ["Reseñas", stats.reviews],
          ].map(([label, value]) => (
            <div key={label} className="rounded-ate-md bg-ate-bg-page border border-ate-border py-1.5">
              <dt className="m-0 text-ate-3xs text-ate-text-hint">{label}</dt>
              <dd className="m-0 text-ate-sm font-bold text-ate-text-primary">
                {formatCount(value)}
              </dd>
            </div>
          ))}
        </dl>

        {profile?.badges?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {profile.badges.map((badge) => (
              <span
                key={badge.badge_key}
                className="inline-flex items-center gap-1 rounded-ate-pill bg-ate-amber-bg px-2 py-0.5 text-ate-3xs font-semibold text-ate-amber"
              >
                <BadgeCheck size={10} /> {String(badge.badge_key).replace(/-/g, " ")}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h2 className="m-0 text-ate-sm font-bold text-ate-text-primary">Misiones</h2>
        <ul className="list-none p-0 m-0 mt-2 space-y-2">
          {(profile?.missions || []).map((mission) => (
            <li key={mission.key} className="flex items-center gap-2">
              <span
                className={`grid place-items-center w-6 h-6 shrink-0 rounded-full ${
                  mission.done ? "bg-ate-green/10 text-ate-green" : "bg-ate-bg-badge text-ate-text-hint"
                }`}
              >
                {mission.done ? <Check size={13} /> : <Star size={12} />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-ate-xs font-semibold text-ate-text-primary">
                  {mission.title}
                </span>
                <span className="block text-ate-3xs text-ate-text-hint">
                  {mission.description}
                </span>
              </span>
              <span className="text-ate-2xs font-bold text-ate-text-secondary">
                {mission.progress}/{mission.target}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-ate-sm font-bold text-ate-text-primary">Mis lugares</h2>
          <span className="text-ate-2xs text-ate-text-hint">{places.length}</span>
        </div>
        {mine.isLoading ? (
          <div className="mt-2 h-16 rounded-ate-md bg-ate-bg-badge animate-skeleton-pulse" />
        ) : places.length ? (
          <ul className="list-none p-0 m-0 mt-2 space-y-2">
            {places.map((place) => (
              <li
                key={place.id}
                className="rounded-ate-md border border-ate-border bg-ate-bg-page p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {place.profile_status === "pending_confirmation" ? (
                      <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                        {place.name}
                      </span>
                    ) : (
                      <Link
                        to={`/${place.slug}`}
                        className="block text-ate-xs font-semibold text-ate-text-primary no-underline truncate"
                      >
                        {place.name}
                      </Link>
                    )}
                    <span className="block text-ate-3xs text-ate-text-hint truncate">
                      {STATUS_LABELS[place.profile_status] || place.profile_status}
                      {place.profile_status === "pending_confirmation" &&
                        ` · ${place.confirmation_count}/${place.required_confirmations}`}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-ate-pill bg-ate-bg-badge px-2 py-0.5 text-ate-3xs font-semibold text-ate-text-secondary">
                    {place.confirmation_count} conf.
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-2 text-ate-xs text-ate-text-hint">
            Aún no has agregado lugares. Empieza con uno cerca de ti.
          </p>
        )}
      </section>

      <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2">
          <MapPin size={15} className="text-ate-text-secondary" />
          <h2 className="m-0 text-ate-sm font-bold text-ate-text-primary">
            Por confirmar cerca de ti
          </h2>
        </div>
        {!location ? (
          <p className="m-0 mt-2 text-ate-xs text-ate-text-secondary">
            Activa tu ubicación en el{" "}
            <Link to="/mapa" className="font-semibold text-ate-text-link">
              mapa
            </Link>{" "}
            para ver lugares pendientes.
          </p>
        ) : pending.isLoading ? (
          <div className="mt-2 h-16 rounded-ate-md bg-ate-bg-badge animate-skeleton-pulse" />
        ) : pendingPlaces.length ? (
          <ul className="list-none p-0 m-0 mt-2 space-y-2">
            {pendingPlaces.map((place) => (
              <li
                key={place.id}
                className="rounded-ate-md border border-ate-border bg-ate-bg-page p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                      {place.name}
                    </span>
                    <span className="block text-ate-3xs text-ate-text-hint">
                      {[place.category, place.neighborhood].filter(Boolean).join(" · ")}
                      {place.distance_km != null ? ` · a ${place.distance_km} km` : ""}
                    </span>
                    <span className="block text-ate-3xs text-ate-text-hint">
                      {place.confirmation_count}/{place.required_confirmations} confirmaciones
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleConfirm(place)}
                    disabled={confirmingId === place.id}
                    className="shrink-0 rounded-ate-lg bg-ate-ink px-2.5 py-2 text-ate-2xs font-bold text-white disabled:opacity-50"
                  >
                    {confirmingId === place.id ? "…" : "Confirmar"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Users}
            title="Nada por confirmar"
            description="Cuando alguien agregue un lugar cerca de ti, aparecerá aquí."
            plain
          />
        )}
      </section>
    </main>
  );
};

export default ExplorerPage;
