import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Send, X } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { chatService } from "../../services/chatService.js";

const formatTime = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const ChatThreadModal = ({ open, onClose, threadId = null, reference = null }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const {
    data: resolved,
    isLoading: resolving,
    isError: resolveError,
    error: resolveErrorData,
  } = useQuery({
    queryKey: ["chat", "resolve", reference?.type, reference?.referenceId],
    queryFn: () => chatService.resolveThread(reference),
    enabled: open && !threadId && Boolean(reference?.type && reference?.referenceId),
  });

  const activeThreadId = threadId || resolved?.thread?.id || null;

  const {
    data,
    isLoading,
    isError,
    error: messagesError,
  } = useQuery({
    queryKey: ["chat", "thread", activeThreadId],
    queryFn: () => chatService.messages(activeThreadId),
    enabled: open && Boolean(activeThreadId),
  });

  const thread = data?.thread || resolved?.thread || null;
  const messages = data?.messages || [];

  const sendMessage = useMutation({
    mutationFn: (text) => chatService.send(activeThreadId, text),
    onSuccess: () => {
      setBody("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["chat"] });
    },
    onError: (err) => setError(err.message),
  });

  useEffect(() => {
    if (open) return;
    setBody("");
    setError("");
  }, [open]);

  useEffect(() => {
    if (!open || !activeThreadId || !data) return undefined;
    let active = true;
    chatService
      .markRead(activeThreadId)
      .then(() => {
        if (!active) return;
        queryClient.invalidateQueries({ queryKey: ["chat", "unread"] });
        queryClient.invalidateQueries({ queryKey: ["chat", "inbox"] });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, activeThreadId, data, queryClient]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ block: "end" });
  }, [open, messages.length]);

  const submit = () => {
    const text = body.trim();
    if (!text || !thread?.is_open || sendMessage.isPending) return;
    setError("");
    sendMessage.mutate(text);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const roleLabel = (message) => {
    if (message.sender_role === "super") return "Aytencargo";
    if (message.sender_role === "business") return thread?.business?.name || "Negocio";
    return thread?.customer?.name || "Cliente";
  };

  const loading = resolving || isLoading;
  const loadError = resolveError || isError;
  const errorMessage =
    resolveErrorData?.message || messagesError?.message || "No se pudo abrir el chat.";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label={thread ? `Chat ${thread.reference_number || ""}` : "Chat"}
      variant="full"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-ate-border p-4">
        <div className="min-w-0">
          <p className="m-0 text-ate-2xs font-semibold uppercase tracking-wide text-ate-text-hint">
            {thread
              ? `${thread.type === "order" ? "Pedido" : "Solicitud"} · ${
                  thread.reference_number || ""
                }`
              : "Chat"}
          </p>
          <h2 className="m-0 mt-1 truncate text-ate-base font-bold text-ate-text-primary">
            {thread ? thread.business.name : "Mensajes"}
          </h2>
          {thread && (
            <p className="m-0 mt-0.5 truncate text-ate-2xs text-ate-text-secondary">
              {thread.customer.name}
              {thread.is_open ? "" : " · Chat cerrado"}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar chat"
          className="ue-touch-target grid shrink-0 place-items-center rounded-full bg-ate-bg-badge text-ate-text-primary"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-ate-bg-page p-4">
        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Cargando mensajes">
            <div className="h-12 w-2/3 rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
            <div className="ml-auto h-12 w-1/2 rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
            <div className="h-12 w-3/5 rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
          </div>
        ) : loadError ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <MessageSquare size={28} className="mx-auto text-ate-text-hint" />
              <p className="mt-2 mb-0 text-ate-sm font-semibold text-ate-text-primary">
                {errorMessage}
              </p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <MessageSquare size={28} className="mx-auto text-ate-text-hint" />
              <p className="mt-2 mb-0 text-ate-sm font-semibold text-ate-text-primary">
                Aún no hay mensajes.
              </p>
              <p className="mt-1 mb-0 text-ate-xs text-ate-text-secondary">
                Escribe el primero para empezar.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((message) => {
              const mine = message.sender_uid === user?.uid;
              return (
                <div
                  key={message.id}
                  className={`flex ${mine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`flex max-w-[85%] flex-col ${
                      mine ? "items-end" : "items-start"
                    }`}
                  >
                    {!mine && (
                      <span className="mb-0.5 text-ate-3xs font-semibold text-ate-text-hint">
                        {roleLabel(message)}
                      </span>
                    )}
                    <div
                      className={`whitespace-pre-line break-words rounded-ate-lg px-3 py-2 text-ate-sm leading-relaxed ${
                        mine
                          ? "bg-ate-ink text-white"
                          : "border border-ate-border bg-ate-bg-card text-ate-text-primary"
                      }`}
                    >
                      {message.body}
                    </div>
                    <span className="mt-0.5 text-ate-3xs text-ate-text-hint">
                      {formatTime(message.created_at)}
                    </span>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {thread && !thread.is_open ? (
        <div className="shrink-0 border-t border-ate-border p-4 text-center text-ate-xs text-ate-text-hint">
          Este chat está cerrado porque el pedido o la solicitud ya no está activo.
        </div>
      ) : (
        <div className="shrink-0 border-t border-ate-border bg-ate-bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
          <div className="flex items-end gap-2">
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value.slice(0, 1000))}
              onKeyDown={handleKeyDown}
              rows={2}
              maxLength={1000}
              disabled={!thread || sendMessage.isPending}
              placeholder="Escribe un mensaje…"
              aria-label="Escribir mensaje"
              className="min-h-11 flex-1 resize-none rounded-ate-lg border border-ate-border bg-ate-bg-input px-3 py-2 text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint outline-none focus:border-ate-border-strong disabled:opacity-60"
            />
            <button
              type="button"
              onClick={submit}
              disabled={!body.trim() || !thread?.is_open || sendMessage.isPending}
              aria-label="Enviar mensaje"
              className="ue-touch-target grid h-11 w-11 shrink-0 place-items-center rounded-ate-lg bg-ate-ink text-white disabled:opacity-40"
            >
              <Send size={18} />
            </button>
          </div>
          {error && <p className="m-0 mt-2 text-ate-xs text-ate-red">{error}</p>}
          <p className="m-0 mt-1 text-right text-ate-3xs text-ate-text-hint">
            {body.length}/1000
          </p>
        </div>
      )}
    </Dialog>
  );
};

export default ChatThreadModal;
