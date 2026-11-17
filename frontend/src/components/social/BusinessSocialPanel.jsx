import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck, MessageCircle, Star, UserCheck, UserPlus, Users } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { socialService } from "../../services/socialService.js";
import { formatCount } from "../../utils/market.js";
import RatingStars from "./RatingStars.jsx";
import ReviewCard from "./ReviewCard.jsx";
import ReviewForm from "./ReviewForm.jsx";
import PostCard from "./PostCard.jsx";
import PostComposer from "./PostComposer.jsx";
import ShareButton from "./ShareButton.jsx";

const BusinessSocialPanel = ({ business }) => {
  const { isLoggedIn, businessRoles } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("reviews");
  const businessId = business?.id;
  const isAdmin = businessRoles.some(
    (role) =>
      Number(role.id) === Number(businessId) &&
      ["admin", "owner", "super"].includes(role.role)
  );

  const socialQuery = useQuery({
    queryKey: ["social", "business", businessId, "social"],
    queryFn: () => socialService.businessSocial(businessId),
    enabled: Boolean(businessId),
    staleTime: 30_000,
  });
  const reviewsQuery = useQuery({
    queryKey: ["social", "business", businessId, "reviews"],
    queryFn: () => socialService.reviews(businessId),
    enabled: Boolean(businessId),
  });
  const postsQuery = useQuery({
    queryKey: ["social", "business", businessId, "posts"],
    queryFn: () => socialService.businessPosts(businessId),
    enabled: Boolean(businessId),
  });

  const social = socialQuery.data;
  const reviews = reviewsQuery.data || [];
  const posts = postsQuery.data || [];
  const myReview = reviews.find((review) => review.is_mine);
  const rating = Number(social?.rating_avg) || 0;

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["social", "business", businessId] });

  const follow = useMutation({
    mutationFn: () =>
      social?.is_following
        ? socialService.unfollow("business", businessId)
        : socialService.follow("business", businessId),
    onSuccess: invalidate,
    onError: (error) => push(error.message, "error"),
  });

  const save = useMutation({
    mutationFn: () =>
      social?.is_saved
        ? socialService.unsave(businessId)
        : socialService.save(businessId),
    onSuccess: invalidate,
    onError: (error) => push(error.message, "error"),
  });

  if (!businessId) return null;

  return (
    <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 text-ate-sm font-bold text-ate-text-primary">Comunidad</h2>
          <div className="flex items-center gap-2 mt-1">
            <RatingStars value={rating} size={14} />
            <span className="text-ate-2xs text-ate-text-hint">
              {rating.toFixed(1)} · {formatCount(social?.rating_count)} reseñas
            </span>
          </div>
          <p className="m-0 mt-1 inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
            <Users size={11} /> {formatCount(social?.followers_count)} seguidores
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isLoggedIn ? (
            <>
              <button
                type="button"
                onClick={() => follow.mutate()}
                disabled={follow.isPending}
                className={`inline-flex items-center gap-1 rounded-ate-lg px-2.5 py-2 text-ate-2xs font-bold disabled:opacity-50 ${
                  social?.is_following
                    ? "border border-ate-border bg-ate-bg-page text-ate-text-secondary"
                    : "bg-ate-ink text-white"
                }`}
              >
                {social?.is_following ? <UserCheck size={13} /> : <UserPlus size={13} />}
                {social?.is_following ? "Siguiendo" : "Seguir"}
              </button>
              <button
                type="button"
                onClick={() => save.mutate()}
                disabled={save.isPending}
                aria-label={social?.is_saved ? "Quitar de guardados" : "Guardar negocio"}
                className={`grid place-items-center w-9 h-9 rounded-ate-lg border disabled:opacity-50 ${
                  social?.is_saved
                    ? "border-ate-border-strong bg-ate-bg-badge text-ate-text-primary"
                    : "border-ate-border bg-ate-bg-page text-ate-text-secondary"
                }`}
              >
                {social?.is_saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
              </button>
            </>
          ) : (
            <Link
              to="/auth/login"
              className="rounded-ate-lg bg-ate-ink px-2.5 py-2 text-ate-2xs font-bold text-white no-underline"
            >
              Entrar para seguir
            </Link>
          )}
        </div>
      </div>

      <div className="mt-2">
        <ShareButton
          title={business.name}
          text={`Mira ${business.name} en Aytencargo`}
          url={`${window.location.origin}/${business.slug}`}
        />
      </div>

      <div className="flex gap-4 mt-3 border-b border-ate-border">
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
        <button
          type="button"
          onClick={() => setTab("posts")}
          className={`pb-2 text-ate-xs font-semibold bg-transparent border-none cursor-pointer inline-flex items-center gap-1 ${
            tab === "posts"
              ? "text-ate-text-primary border-b-2 border-ate-ink"
              : "text-ate-text-hint"
          }`}
        >
          <MessageCircle size={12} /> Publicaciones ({posts.length})
        </button>
      </div>

      {tab === "reviews" ? (
        <div className="mt-3 space-y-2">
          {isLoggedIn && !myReview && (
            <ReviewForm businessId={businessId} onCreated={invalidate} />
          )}
          {isLoggedIn && myReview && (
            <p className="m-0 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-2.5 text-ate-2xs text-ate-text-secondary">
              Ya reseñaste este negocio. Puedes eliminar tu reseña desde la tarjeta.
            </p>
          )}
          {!isLoggedIn && (
            <p className="m-0 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-2.5 text-ate-2xs text-ate-text-secondary">
              <Link to="/auth/login" className="font-semibold text-ate-text-link">
                Inicia sesión
              </Link>{" "}
              para dejar tu reseña.
            </p>
          )}

          {reviewsQuery.isLoading ? (
            <div className="h-20 rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
          ) : reviews.length ? (
            reviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                onVoted={invalidate}
                onDeleted={invalidate}
              />
            ))
          ) : (
            <p className="m-0 inline-flex items-center gap-1 text-ate-xs text-ate-text-hint">
              <Star size={12} /> Aún no hay reseñas. Sé el primero.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {isAdmin && (
            <PostComposer
              businessId={businessId}
              businessName={business.name}
              onCreated={invalidate}
            />
          )}
          {postsQuery.isLoading ? (
            <div className="h-20 rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
          ) : posts.length ? (
            posts.map((post) => (
              <PostCard key={post.id} post={post} onChanged={invalidate} showBusiness={false} />
            ))
          ) : (
            <p className="m-0 text-ate-xs text-ate-text-hint">
              Aún no hay publicaciones de este negocio.
            </p>
          )}
        </div>
      )}
    </section>
  );
};

export default BusinessSocialPanel;
