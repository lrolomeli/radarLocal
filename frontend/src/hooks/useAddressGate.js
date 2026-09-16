import { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addressService } from "../services/addressService.js";

export function useAddresses(options = {}) {
  return useQuery({
    queryKey: ["addresses"],
    queryFn: () => addressService.list(),
    ...options,
  });
}

export function useAddressGate() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAddresses();
  const [open, setOpen] = useState(false);
  const pendingRef = useRef(null);

  const addresses = data || [];
  const activeAddress = addresses.find((a) => a.is_active) || null;
  const hasAddress = Boolean(activeAddress);

  const closeGate = useCallback(() => {
    setOpen(false);
    pendingRef.current = null;
  }, []);

  const requireAddress = useCallback(
    (action) => {
      if (hasAddress) {
        action?.();
        return true;
      }
      pendingRef.current = typeof action === "function" ? action : null;
      setOpen(true);
      return false;
    },
    [hasAddress]
  );

  const handleSaved = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["addresses"] });
    setOpen(false);
    const fn = pendingRef.current;
    pendingRef.current = null;
    fn?.();
  }, [queryClient]);

  return {
    addresses,
    activeAddress,
    hasAddress,
    isLoading,
    requireAddress,
    closeGate,
    handleSaved,
    gateProps: { open, address: null, onClose: closeGate, onSaved: handleSaved },
  };
}