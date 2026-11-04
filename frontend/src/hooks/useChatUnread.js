import { useQuery } from "@tanstack/react-query";
import { chatService } from "../services/chatService.js";

export const useChatUnread = ({ scope, businessId, enabled = true } = {}) => {
  const { data } = useQuery({
    queryKey: ["chat", "unread", scope || null, businessId ?? null],
    queryFn: () => chatService.unread({ scope, businessId }),
    enabled,
    refetchInterval: 30000,
  });

  return {
    total: Number(data?.total) || 0,
    orders: data?.orders || {},
    orderRequests: data?.order_requests || {},
  };
};
