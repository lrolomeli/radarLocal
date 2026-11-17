import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle, Send, Store, Trash2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { socialService } from "../../services/socialService.js";
import { rankLabel, relativeDate } from "../../utils/market.js";
import ShareButton from "./ShareButton.jsx";

const Avatar = ({ user, size = 9 }) => {
  const initial = (user?.name || "U").slice(0, 1).toUpperCase();
  const sizeClass = size === 7 ? "w-7 h-7 text-ate-2xs" : "w-9 h-9 text-ate-sm";
  return (
    <span
      className={`grid place-items-center ${sizeClass} shrink-0 rounded-full bg-ate-bg-badge font-bold text-ate-text-primary overflow-hidden`}
    >
      {user?.avatar ? (
        <img src={user.avatar} alt="" className="w-full h-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
};

const PostCard = ({ post, onChanged, showBusiness = true }) => {
  const { isLoggedIn } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [showComments, setShowComments] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likeCount, setLikeCount] = useState(post.like_count);

  useEffect(() => {
    setLiked(post.liked_by_me);
    setLikeCount(post.like_count);
  }, [post.id, post.liked_by_me, post.like_count]);

  const { data: comments = [], isLoading: loadingComments } = useQuery({
    queryKey: ["social", "comments", post.id],
    queryFn: () => socialService.comments(post.id),
    enabled: showComments,
  });

  const like = useMutation({
    mutationFn: () => socialService.likePost(post.id),
    onSuccess: (data) => {
      setLiked(data.liked);
      setLikeCount(data.count);
      onChanged?.();
    },
    onError: (error) => push(error.message, "error"),
  });

  const remove = useMutation({
    mutationFn: () => socialService.deletePost(post.id),
    onSuccess: () => {
      push("Publicación eliminada", "success");
      onChanged?.();
    },
    onError: (error) => push(error.message, "error"),
  });

  const createComment = useMutation({
    mutationFn: () => socialService.createComment(post.id, commentBody.trim()),
    onSuccess: () => {
      setCommentBody("");
      queryClient.invalidateQueries({ queryKey: ["social", "comments", post.id] });
      onChanged?.();
    },
    onError: (error) => push(error.message, "error"),
  });

  const removeComment = useMutation({
    mutationFn: (commentId) => socialService.deleteComment(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["social", "comments", post.id] });
      onChanged?.();
    },
    onError: (error) => push(error.message, "error"),
  });

  const handleDeletePost = () => {
    if (window.confirm("¿Eliminar esta publicación?")) remove.mutate();
  };

  const handleDeleteComment = (commentId) => {
    if (window.confirm("¿Eliminar este comentario?")) removeComment.mutate(commentId);
  };

  const submitComment = (event) => {
    event.preventDefault();
    if (!commentBody.trim()) return;
    createComment.mutate();
  };

  return (
    <article className="rounded-ate-lg border border-ate-border bg-ate-bg-card p-3">
      <header className="flex items-start gap-2.5">
        <Link to={`/perfil/${post.author.uid}`} className="shrink-0 no-underline">
          <Avatar user={post.author} />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <Link
              to={`/perfil/${post.author.uid}`}
              className="text-ate-sm font-semibold text-ate-text-primary no-underline truncate"
            >
              {post.author.name || "Usuario"}
            </Link>
            {rankLabel(post.author.rank) && (
              <span className="text-ate-2xs text-ate-text-hint">{rankLabel(post.author.rank)}</span>
            )}
            {showBusiness && post.business && (
              <>
                <span className="text-ate-2xs text-ate-text-hint">·</span>
                <Link
                  to={`/${post.business.slug}`}
                  className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link no-underline truncate"
                >
                  <Store size={11} /> {post.business.name}
                </Link>
              </>
            )}
          </div>
          <span className="block text-ate-2xs text-ate-text-hint">
            {relativeDate(post.created_at)}
          </span>
        </div>
        {post.is_mine && (
          <button
            type="button"
            onClick={handleDeletePost}
            disabled={remove.isPending}
            aria-label="Eliminar publicación"
            className="grid place-items-center w-8 h-8 shrink-0 rounded-full text-ate-text-hint hover:bg-ate-bg-badge disabled:opacity-50"
          >
            <Trash2 size={14} />
          </button>
        )}
      </header>

      <p className="m-0 mt-2 text-ate-sm text-ate-text-primary whitespace-pre-line">
        {post.body}
      </p>

      {Array.isArray(post.media) && post.media.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {post.media.map((url, index) => (
            <img
              key={`${url}-${index}`}
              src={url}
              alt=""
              className="w-full aspect-square object-cover rounded-ate-md"
              loading="lazy"
              decoding="async"
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-4 mt-2.5">
        <button
          type="button"
          onClick={() => (isLoggedIn ? like.mutate() : push("Inicia sesión para reaccionar", "info"))}
          disabled={like.isPending}
          className={`inline-flex items-center gap-1 text-ate-2xs font-semibold bg-transparent border-none cursor-pointer p-0 disabled:opacity-50 ${
            liked ? "text-ate-red" : "text-ate-text-hint"
          }`}
        >
          <Heart size={13} fill={liked ? "currentColor" : "none"} /> {likeCount}
        </button>
        <button
          type="button"
          onClick={() => setShowComments((value) => !value)}
          className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-hint bg-transparent border-none cursor-pointer p-0"
        >
          <MessageCircle size={13} /> {post.comment_count}
        </button>
        <span className="ml-auto">
          <ShareButton
            title={post.author.name}
            text={String(post.body || "").slice(0, 120)}
            url={
              post.business
                ? `${window.location.origin}/${post.business.slug}`
                : `${window.location.origin}/perfil/${post.author.uid}`
            }
            compact
          />
        </span>
      </div>

      {showComments && (
        <div className="mt-2.5 border-t border-ate-border pt-2.5 space-y-2">
          {loadingComments ? (
            <div className="h-10 rounded-ate-md bg-ate-bg-badge animate-skeleton-pulse" />
          ) : comments.length ? (
            <ul className="list-none p-0 m-0 space-y-2">
              {comments.map((comment) => (
                <li key={comment.id} className="flex items-start gap-2">
                  <Avatar user={comment.user} size={7} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/perfil/${comment.user.uid}`}
                        className="text-ate-2xs font-semibold text-ate-text-primary no-underline"
                      >
                        {comment.user.name || "Usuario"}
                      </Link>
                      <span className="text-ate-3xs text-ate-text-hint">
                        {relativeDate(comment.created_at)}
                      </span>
                    </div>
                    <p className="m-0 text-ate-xs text-ate-text-secondary">{comment.body}</p>
                  </div>
                  {comment.is_mine && (
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(comment.id)}
                      aria-label="Eliminar comentario"
                      className="grid place-items-center w-7 h-7 shrink-0 rounded-full text-ate-text-hint hover:bg-ate-bg-badge"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-ate-2xs text-ate-text-hint">
              Aún no hay comentarios. Sé el primero.
            </p>
          )}

          {isLoggedIn ? (
            <form onSubmit={submitComment} className="flex items-center gap-1.5">
              <input
                value={commentBody}
                onChange={(event) => setCommentBody(event.target.value)}
                maxLength={500}
                placeholder="Escribe un comentario…"
                className="flex-1 min-w-0 px-2.5 py-2 rounded-ate-md border border-ate-border bg-ate-bg-input text-ate-xs text-ate-text-primary outline-none focus:border-ate-border-strong"
              />
              <button
                type="submit"
                disabled={createComment.isPending || !commentBody.trim()}
                aria-label="Enviar comentario"
                className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-ink text-white disabled:opacity-50"
              >
                <Send size={14} />
              </button>
            </form>
          ) : (
            <p className="m-0 text-ate-2xs text-ate-text-hint">
              <Link to="/auth/login" className="font-semibold text-ate-text-link">
                Inicia sesión
              </Link>{" "}
              para comentar.
            </p>
          )}
        </div>
      )}
    </article>
  );
};

export default PostCard;
