import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "../../contexts/ToastContext.jsx";
import { socialService } from "../../services/socialService.js";
import TextField from "../../ui/TextField.jsx";
import RatingStars from "./RatingStars.jsx";

const ReviewForm = ({ businessId, onCreated }) => {
  const { push } = useToast();
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  const create = useMutation({
    mutationFn: () => socialService.createReview(businessId, { rating, body }),
    onSuccess: () => {
      setBody("");
      setRating(5);
      setError("");
      push("Reseña publicada. ¡Gracias!", "success");
      onCreated?.();
    },
    onError: (err) => setError(err.message),
  });

  const submit = (event) => {
    event.preventDefault();
    if (body.trim().length < 10) {
      setError("Escribe al menos 10 caracteres.");
      return;
    }
    setError("");
    create.mutate();
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-ate-lg border border-ate-border bg-ate-bg-card p-3 space-y-2"
    >
      <p className="m-0 text-ate-sm font-semibold text-ate-text-primary">Deja tu reseña</p>
      <RatingStars value={rating} onChange={setRating} readOnly={false} size={22} />
      <TextField
        label="Tu experiencia"
        multiline
        rows={3}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="Cuenta qué te pareció el lugar, el servicio o los precios…"
        maxLength={1000}
      />
      {error && <p className="m-0 text-ate-2xs text-ate-red">{error}</p>}
      <button
        type="submit"
        disabled={create.isPending}
        className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
      >
        {create.isPending ? "Publicando…" : "Publicar reseña"}
      </button>
    </form>
  );
};

export default ReviewForm;
