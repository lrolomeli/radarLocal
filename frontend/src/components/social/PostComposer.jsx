import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Send, Store } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { socialService } from "../../services/socialService.js";
import TextField from "../../ui/TextField.jsx";

const PostComposer = ({ businessId = null, businessName = null, onCreated }) => {
  const { isLoggedIn } = useAuth();
  const { push } = useToast();
  const [body, setBody] = useState("");

  const create = useMutation({
    mutationFn: () =>
      socialService.createPost({
        body: body.trim(),
        ...(businessId ? { business_id: businessId } : {}),
      }),
    onSuccess: () => {
      setBody("");
      push("Publicación creada", "success");
      onCreated?.();
    },
    onError: (error) => push(error.message, "error"),
  });

  if (!isLoggedIn) {
    return (
      <div className="rounded-ate-lg border border-ate-border bg-ate-bg-card p-3 text-center">
        <p className="m-0 text-ate-xs text-ate-text-secondary">
          <Link to="/auth/login" className="font-semibold text-ate-text-link">
            Inicia sesión
          </Link>{" "}
          para publicar y recomendar lugares.
        </p>
      </div>
    );
  }

  const submit = (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    create.mutate();
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-ate-lg border border-ate-border bg-ate-bg-card p-3"
    >
      {businessId && (
        <p className="m-0 mb-2 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-secondary">
          <Store size={12} /> Publicando como {businessName || "tu negocio"}
        </p>
      )}
      <TextField
        label={null}
        multiline
        rows={3}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="Comparte una recomendación, una promoción o algo del barrio…"
        maxLength={2000}
      />
      <div className="flex items-center justify-between gap-2 mt-1.5">
        <span className="text-ate-2xs text-ate-text-hint">{body.length}/2000</span>
        <button
          type="submit"
          disabled={create.isPending || !body.trim()}
          className="inline-flex items-center gap-1.5 ue-touch-target rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white disabled:opacity-50"
        >
          <Send size={13} /> {create.isPending ? "Publicando…" : "Publicar"}
        </button>
      </div>
    </form>
  );
};

export default PostComposer;
