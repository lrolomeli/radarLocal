import { useCallback, useRef, useState } from "react";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { storefrontService } from "../services/storefrontService.js";
import { useEffectiveLocation } from "./useEffectiveLocation.js";
import {
  BUSINESS_WITHOUT_LOCATION_MESSAGE,
  LOCATION_REQUIRED_MESSAGE,
  OUT_OF_RANGE_MESSAGE,
} from "../utils/messages.js";

export function useRangeGate() {
  const { prompt } = useLocation();
  const { location } = useEffectiveLocation();
  const { push } = useToast();
  const [pending, setPending] = useState(false);
  const busyRef = useRef(false);

  const ensureInRange = useCallback(
    async (business) => {
      if (!business) return false;
      if (business.in_range === true) return true;
      if (business.in_range === false) {
        push(OUT_OF_RANGE_MESSAGE, "error", 7000);
        return false;
      }
      if (busyRef.current) return false;

      busyRef.current = true;
      setPending(true);
      try {
        let loc = location;
        if (!loc) {
          loc = await prompt();
        }
        if (!loc) {
          push(LOCATION_REQUIRED_MESSAGE, "error", 7000);
          return false;
        }

        const fresh = await storefrontService.business(business.slug, loc);
        const inRange = fresh?.business?.in_range;
        if (inRange === false) {
          push(OUT_OF_RANGE_MESSAGE, "error", 7000);
          return false;
        }
        if (inRange !== true) {
          push(BUSINESS_WITHOUT_LOCATION_MESSAGE, "error", 7000);
          return false;
        }
        return true;
      } catch (err) {
        push(err?.message || "No pudimos verificar tu ubicación", "error", 6000);
        return false;
      } finally {
        busyRef.current = false;
        setPending(false);
      }
    },
    [location, prompt, push]
  );

  return { ensureInRange, pending };
}
