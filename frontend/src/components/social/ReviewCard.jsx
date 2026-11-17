import { useMutation } from "@tanstack/react-query";
import { BadgeCheck, ThumbsUp, Trash2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { socialService } from "../../services/socialService.js";
import RatingStars from "./RatingStars.jsx";
import { rankLabel, relativeDate } from "../../utils/market.js";

const ReviewCard = ({ review, onVoted, onDeleted }) => {
  const { isLoggedIn } = useAuth();
  const { push } = useToast();

  const vote = useMutation({
    mutationFn: () => socialService.voteReview(review.id),
    onSuccess: (data) => {
      if (data?.helpful) push("Gracias por marcar la reseña como útil", "success");
      onVoted?.();
    },
    onError: (error) => push(error.message, "error"),
  });

  const remove = useMutation({
    mutationFn: () => socialService.deleteReview(review.id),
    onSuccess: () => {
      push("Reseña eliminada", "success");
      onDeleted?.();
    },
    onError: (error) => push(error.message, "error"),
  });

  const handleDelete = () => {
    if (window.confirm("¿Eliminar tu reseña?")) remove.mutate();
  };

  const initial = (review.user?.name || "U").slice(0, 1).toUpperCase();

  return (
    <article className="rounded-ate-lg border border-ate-border bg-ate-bg-card p-3">
      <div className="flex items-start gap-2.5">
        <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge text-ate-sm font-bold text-ate-text-primary overflow-hidden">
          {review.user?.avatar ? (
            <img src={review.user.avatar} alt="" className="w-full h-full object-cover" />
          ) : (
            initial
          )}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-ate-sm font-semibold text-ate-text-primary truncate">
              {review.user?.name || "Usuario"}
            </span>
            {rankLabel(review.user?.rank) && (
              <span className="text-ate-2xs text-ate-text-hint">
                {rankLabel(review.user.rank)}
              </span>
            )}
            {review.verified_purchase && (
              <span className="inline-flex items-center gap-0.5 rounded-ate-pill bg-ate-green/10 px-1.5 py-0.5 text-ate-3xs font-semibold text-ate-green">
                <BadgeCheck size={10} /> Compra verificada
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <RatingStars value={review.rating} size={13} />
            <span className="text-ate-2xs text-ate-text-hint">
              {relativeDate(review.created_at)}
            </span>
          </div>
          <p className="m-0 mt-1.5 text-ate-xs text-ate-text-secondary whitespace-pre-line">
            {review.body}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 mt-2 pl-11">
        {isLoggedIn && !review.is_mine && (
          <button
            type="button"
            onClick={() => vote.mutate()}
            disabled={vote.isPending}
            className={`inline-flex items-center gap-1 text-ate-2xs font-semibold bg-transparent border-none cursor-pointer p-0 disabled:opacity-50 ${
              review.helpful_by_me ? "text-ate-text-link" : "text-ate-text-hint"
            }`}
          >
            <ThumbsUp size={12} /> Útil ({review.helpful_count})
          </button>
        )}
        {review.is_mine && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={remove.isPending}
            className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-red bg-transparent border-none cursor-pointer p-0 disabled:opacity-50"
          >
            <Trash2 size={12} /> Eliminar
          </button>
        )}
      </div>
    </article>
  );
};

export default ReviewCard;
