import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send, Star } from "lucide-react";
import { orderService } from "../../services/orderService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const Stars = ({ value, onChange, disabled = false }) => (
  <div className="flex items-center gap-1" role={onChange ? "radiogroup" : undefined} aria-label="Calificación">
    {[1, 2, 3, 4, 5].map((star) => (
      <button
        key={star}
        type="button"
        disabled={disabled || !onChange}
        onClick={() => onChange?.(star)}
        aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
        aria-pressed={value >= star}
        className={`grid h-11 w-11 place-items-center rounded-ate-full bg-transparent disabled:cursor-default ${
          value >= star ? "text-ate-amber" : "text-ate-text-hint"
        }`}
      >
        <Star size={24} className={value >= star ? "fill-ate-amber" : ""} />
      </button>
    ))}
  </div>
);

const DriverRatingCard = ({ order }) => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  const mutation = useMutation({
    mutationFn: () => orderService.rateDriver(order.id, { rating, comment }),
    onSuccess: () => {
      push("Calificación enviada", "success");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
    },
    onError: (err) => push(err.message, "error", 6000),
  });

  if (order.status !== "delivered" || !order.driver_id) return null;

  const driverName =
    [order.driver_first_name, order.driver_last_name].filter(Boolean).join(" ") ||
    "tu repartidor";

  if (order.order_driver_rating) {
    return (
      <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Tu calificación</h2>
        <div className="mt-2 flex items-center gap-2">
          <Stars value={order.order_driver_rating} disabled />
          <span className="text-ate-xs font-semibold text-ate-text-primary">
            {order.order_driver_rating} de 5
          </span>
        </div>
        <p className="mt-1 text-ate-2xs text-ate-text-hint m-0">
          Calificaste a {driverName}.
        </p>
        {order.order_driver_rating_comment && (
          <p className="mt-2 rounded-ate-md bg-ate-bg-badge p-3 text-ate-xs text-ate-text-secondary m-0">
            “{order.order_driver_rating_comment}”
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
      <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
        Califica a {driverName}
      </h2>
      <p className="mt-1 text-ate-2xs text-ate-text-hint m-0">
        Tu calificación ayuda a otros clientes a elegir repartidor.
      </p>
      <div className="mt-2">
        <Stars value={rating} onChange={setRating} />
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={500}
        rows={3}
        placeholder="Comentario opcional"
        className="mt-2 w-full rounded-ate-lg border border-ate-border bg-ate-bg-input px-3 py-2 text-ate-xs text-ate-text-primary outline-none focus:border-ate-border-strong"
      />
      <button
        type="button"
        onClick={() => {
          if (!rating) return push("Elige de 1 a 5 estrellas", "error");
          mutation.mutate();
        }}
        disabled={mutation.isPending}
        className="mt-2 inline-flex w-full ue-touch-target items-center justify-center gap-1.5 rounded-ate-lg bg-ate-ink text-ate-sm font-bold text-white disabled:opacity-50"
      >
        <Send size={14} /> {mutation.isPending ? "Enviando…" : "Enviar calificación"}
      </button>
    </section>
  );
};

export default DriverRatingCard;
