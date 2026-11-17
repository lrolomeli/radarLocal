import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Compass, MapPin, Star, UserCheck, UserPlus } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { socialService } from "../services/socialService.js";
import PostCard from "../components/social/PostCard.jsx";
import RatingStars from "../components/social/RatingStars.jsx";
import ShareButton from "../components/social/ShareButton.jsx";
import EmptyState from "../ui/EmptyState.jsx";
import ErrorState from "../ui/ErrorState.jsx";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { formatCount, rankLabel, relativeDate } from "../utils/market.js";

const formatMemberSince = (value) => {
  if (!value) return null;
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(value));
};

const badgeLabel = (key) => String(key || "").replace(/-/g, " ");

const ProfilePage = () => {
  const { uid } = useParams();
  const { user: me, isLoggedIn } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("posts");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["social", "profile", uid],
    queryFn: () => socialService.profile(uid),
    retry: false,
  });

  const isOwn = me?.uid === uid;

  const follow = useMutation({
    mutationFn: () =>
      data?.is_following
        ? socialService.unfollow("user", uid)
        : socialService.follow("user", uid),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["social", "profile", uid] }),
    onError: (err) => push(err.message, "error"),
  });

  usePageMeta({
    title: data?.user?.name,
    description: data?.user?.bio || "Perfil de la comunidad de Aytencargo.",
    image: data?.user?.avatar,
    type: "profile",
    enabled: Boolean(data),
  });

  if (isLoading) {
    return (
      <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10">
        <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      </main>
    );
  }

  if (isError) {
    return (
      <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10">
        <ErrorState
          title={error?.status === 403 ? "Perfil privado" : "No pudimos cargar el perfil"}
          description={
            error?.status === 403
              ? "Este usuario decidió no mostrar su perfil."
              : error?.message || "Revisa tu conexión e intenta de nuevo."
          }
          onRetry={error?.status === 403 ? undefined : refetch}
        />
      </main>
    );
  }

  const { user, progress, badges, stats, reviews, posts } = data;
  const initial = (user.name || "U").slice(0, 1).toUpperCase();
  const nextRank = progress?.next?.name;

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-start gap-3">
          <span className="grid place-items-center w-16 h-16 shrink-0 rounded-full bg-ate-bg-badge text-ate-lg font-bold text-ate-text-primary overflow-hidden">
            {user.avatar ? (
              <img src={user.avatar} alt="" className="w-full h-full object-cover" />
            ) : (
              initial
            )}
          </span>
          <div className="flex-1 min-w-0">
            <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary truncate">
              {user.name || "Usuario"}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
              {rankLabel(user.rank) && (
                <span className="rounded-ate-pill bg-ate-bg-badge px-2 py-0.5 text-ate-2xs font-semibold text-ate-text-secondary">
                  {rankLabel(user.rank)}
                </span>
              )}
              {user.neighborhood && (
                <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
                  <MapPin size={11} /> {user.neighborhood}
                </span>
              )}
            </div>
            {user.bio && (
              <p className="m-0 mt-1.5 text-ate-xs text-ate-text-secondary">{user.bio}</p>
            )}
            {formatMemberSince(user.member_since) && (
              <p className="m-0 mt-1 text-ate-2xs text-ate-text-hint">
                Miembro desde {formatMemberSince(user.member_since)}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isLoggedIn && !isOwn && (
              <button
                type="button"
                onClick={() => follow.mutate()}
                disabled={follow.isPending}
                className={`inline-flex items-center gap-1 rounded-ate-lg px-2.5 py-2 text-ate-2xs font-bold disabled:opacity-50 ${
                  data.is_following
                    ? "border border-ate-border bg-ate-bg-page text-ate-text-secondary"
                    : "bg-ate-ink text-white"
                }`}
              >
                {data.is_following ? <UserCheck size={13} /> : <UserPlus size={13} />}
                {data.is_following ? "Siguiendo" : "Seguir"}
              </button>
            )}
            <ShareButton
              title={data.user.name}
              text={`Conoce el perfil de ${data.user.name} en Aytencargo`}
              url={`${window.location.origin}/perfil/${uid}`}
              compact
            />
          </div>
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between text-ate-2xs text-ate-text-hint">
            <span>{progress?.xp || 0} XP</span>
            {nextRank ? (
              <span>
                {progress.xpToNext} XP para {nextRank}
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

        <dl className="grid grid-cols-5 gap-2 mt-3 m-0 text-center">
          {[
            ["Reseñas", stats.reviews],
            ["Posts", stats.posts],
            ["Lugares", stats.places],
            ["Seguidores", stats.followers],
            ["Siguiendo", stats.following],
          ].map(([label, value]) => (
            <div key={label} className="rounded-ate-md bg-ate-bg-page border border-ate-border py-1.5">
              <dt className="m-0 text-ate-3xs text-ate-text-hint">{label}</dt>
              <dd className="m-0 text-ate-sm font-bold text-ate-text-primary">
                {formatCount(value)}
              </dd>
            </div>
          ))}
        </dl>

        {badges?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {badges.map((badge) => (
              <span
                key={badge.badge_key}
                className="inline-flex items-center gap-1 rounded-ate-pill bg-ate-amber-bg px-2 py-0.5 text-ate-3xs font-semibold text-ate-amber"
              >
                <BadgeCheck size={10} /> {badgeLabel(badge.badge_key)}
              </span>
            ))}
          </div>
        )}

        {isOwn && (
          <Link
            to="/explorador"
            className="mt-3 inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary no-underline"
          >
            <Compass size={13} /> Ver mi progreso de explorador
          </Link>
        )}
      </section>

      <div className="flex gap-4 mt-3 border-b border-ate-border">
        <button
          type="button"
          onClick={() => setTab("posts")}
          className={`pb-2 text-ate-xs font-semibold bg-transparent border-none cursor-pointer ${
            tab === "posts"
              ? "text-ate-text-primary border-b-2 border-ate-ink"
              : "text-ate-text-hint"
          }`}
        >
          Publicaciones ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("reviews")}
          className={`pb-2 text-ate-xs font-semibold bg-transparent border-none cursor-pointer ${
            tab === "reviews"
              ? "text-ate-text-primary border-b-2 border-ate-ink"
              : "text-ate-text-hint"
          }`}
        >
          Reseñas ({reviews.length})
        </button>
      </div>

      <div className="mt-3">
        {tab === "posts" ? (
          posts.length ? (
            <ul className="list-none p-0 m-0 space-y-3">
              {posts.map((post) => (
                <li key={post.id}>
                  <PostCard
                    post={post}
                    onChanged={() => queryClient.invalidateQueries({ queryKey: ["social", "profile", uid] })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Star}
              title="Sin publicaciones"
              description="Cuando publique algo, aparecerá aquí."
              plain
            />
          )
        ) : reviews.length ? (
          <ul className="list-none p-0 m-0 space-y-2">
            {reviews.map((review) => (
              <li
                key={review.id}
                className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={`/${review.business_slug}`}
                    className="text-ate-sm font-semibold text-ate-text-primary no-underline truncate"
                  >
                    {review.business_name}
                  </Link>
                  <RatingStars value={review.rating} size={12} />
                </div>
                <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">{review.body}</p>
                <p className="m-0 mt-1 text-ate-3xs text-ate-text-hint">
                  {relativeDate(review.created_at)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Star}
            title="Sin reseñas"
            description="Cuando reseñe un negocio, aparecerá aquí."
            plain
          />
        )}
      </div>
    </main>
  );
};

export default ProfilePage;
