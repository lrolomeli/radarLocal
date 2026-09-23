import { useEffect, useRef } from "react";
import { useLocation } from "../../contexts/LocationContext.jsx";
import { useEffectiveLocation } from "../../hooks/useEffectiveLocation.js";

const LocationOnboardingGate = () => {
  const { prompt } = useLocation();
  const { location, isLoading } = useEffectiveLocation();
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    if (isLoading) return;
    if (location) return;
    firedRef.current = true;
    prompt();
  }, [isLoading, location, prompt]);

  return null;
};

export default LocationOnboardingGate;
