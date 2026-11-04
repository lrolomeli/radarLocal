import { MessageSquare } from "lucide-react";

const ChatButton = ({ onClick, count = 0, label = "Chat", className = "" }) => (
  <button
    type="button"
    onClick={onClick}
    className={`ue-touch-target inline-flex items-center justify-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-xs font-semibold text-ate-text-primary ${className}`}
  >
    <MessageSquare size={14} aria-hidden="true" />
    {label}
    {count > 0 && (
      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-ate-red px-1 text-ate-3xs font-bold text-white">
        {count > 99 ? "99+" : count}
      </span>
    )}
  </button>
);

export default ChatButton;
