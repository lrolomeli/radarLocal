import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../contexts/AuthContext.jsx";
import { API_BASE_URL } from "../config.js";

const EVENT_QUERY_KEYS = [
  ["orders", "mine"],
  ["orders", "detail"],
  ["orders", "super"],
  ["orders", "admin"],
  ["order-requests"],
  ["driver", "requests"],
  ["driver", "available"],
  ["driver", "active"],
  ["driver", "history"],
];

export const useOrderEvents = ({ onEvent, enabled = true } = {}) => {
  const { isLoggedIn } = useAuth();
  const queryClient = useQueryClient();
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    if (!enabled || !isLoggedIn) return undefined;

    const token = localStorage.getItem("ecd_token");
    if (!token) return undefined;

    const base = API_BASE_URL.startsWith("http") ? API_BASE_URL : `${window.location.origin}${API_BASE_URL}`;
    const source = new EventSource(`${base}/events?token=${encodeURIComponent(token)}`);

    const handle = (event) => (raw) => {
      let payload = null;
      try {
        payload = JSON.parse(raw.data);
      } catch {
        payload = null;
      }
      for (const key of EVENT_QUERY_KEYS) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      handlerRef.current?.(event, payload);
    };

    const handleDriverRequest = (raw) => {
      let payload = null;
      try {
        payload = JSON.parse(raw.data);
      } catch {
        payload = null;
      }
      queryClient.invalidateQueries({ queryKey: ["super", "users"] });
      handlerRef.current?.("driver_request", payload);
    };

    const handleBusinessRequest = (raw) => {
      let payload = null;
      try {
        payload = JSON.parse(raw.data);
      } catch {
        payload = null;
      }
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      handlerRef.current?.("business_request", payload);
    };

    const handleChatMessage = (raw) => {
      let payload = null;
      try {
        payload = JSON.parse(raw.data);
      } catch {
        payload = null;
      }
      queryClient.invalidateQueries({ queryKey: ["chat"] });
      handlerRef.current?.("chat_message", payload);
    };

    const listeners = {
      order_created: handle("order_created"),
      order_status_changed: handle("order_status_changed"),
      order_modified: handle("order_modified"),
      order_available: handle("order_available"),
      orders_changed: handle("orders_changed"),
      order_request_created: handle("order_request_created"),
      order_request_updated: handle("order_request_updated"),
      driver_request: handleDriverRequest,
      business_request: handleBusinessRequest,
      chat_message: handleChatMessage,
    };
    for (const [name, listener] of Object.entries(listeners)) {
      source.addEventListener(name, listener);
    }

    return () => {
      for (const [name, listener] of Object.entries(listeners)) {
        source.removeEventListener(name, listener);
      }
      source.close();
    };
  }, [enabled, isLoggedIn, queryClient]);
};
