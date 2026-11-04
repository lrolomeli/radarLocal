import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { chatService } from "../../services/chatService.js";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import EmptyState from "../../ui/EmptyState.jsx";
import ChatThreadModal from "./ChatThreadModal.jsx";

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const ChatInbox = ({ scope, businessId, title = "Mensajes", description = "" }) => {
  const [openThread, setOpenThread] = useState(null);
  useOrderEvents();

  const { data: threads = [], isLoading } = useQuery({
    queryKey: ["chat", "inbox", scope || null, businessId ?? null],
    queryFn: () => chatService.inbox({ scope, businessId }),
    refetchInterval: 30000,
  });

  const isBusiness = scope === "business";
  const isSuper = !scope;

  return (
    <div>
      <div className="mb-4">
        <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">{title}</h1>
        {description && (
          <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">{description}</p>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-24 rounded-ate-lg border border-ate-border bg-ate-bg-card animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : threads.length ? (
        <ul className="m-0 list-none space-y-2 p-0">
          {threads.map((thread) => {
            const heading = isBusiness
              ? thread.customer.name
              : thread.business.name;
            return (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => setOpenThread(thread)}
                  className="flex w-full items-center gap-3 rounded-ate-lg border border-ate-border bg-ate-bg-card p-3 text-left"
                >
                  <BusinessLogo
                    logo={thread.business.logo}
                    className="h-11 w-11 shrink-0 rounded-ate-full border border-ate-border bg-ate-bg-card p-1.5"
                    fallbackBg={false}
                    iconSize={18}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-ate-sm font-bold text-ate-text-primary">
                        {heading}
                      </span>
                      {thread.unread_count > 0 && (
                        <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-ate-red px-1 text-ate-3xs font-bold text-white">
                          {thread.unread_count > 99 ? "99+" : thread.unread_count}
                        </span>
                      )}
                      {!thread.is_open && (
                        <span className="shrink-0 rounded-ate-pill bg-ate-bg-badge px-2 py-0.5 text-ate-3xs font-semibold text-ate-text-secondary">
                          Cerrado
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-ate-2xs text-ate-text-hint">
                      {thread.type === "order" ? "Pedido" : "Solicitud"} ·{" "}
                      {thread.reference_number}
                      {isSuper ? ` · ${thread.customer.name}` : ""}
                    </span>
                    <span className="mt-0.5 block truncate text-ate-xs text-ate-text-secondary">
                      {thread.last_message?.body || "Sin mensajes"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-ate-3xs text-ate-text-hint">
                    {formatDate(thread.last_message?.created_at || thread.updated_at)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={MessageSquare}
          title="No tienes mensajes."
          description="Cuando escribas o recibas un mensaje de un pedido o solicitud, aparecerá aquí."
        />
      )}

      <ChatThreadModal
        open={Boolean(openThread)}
        threadId={openThread?.id || null}
        onClose={() => setOpenThread(null)}
      />
    </div>
  );
};

export default ChatInbox;
