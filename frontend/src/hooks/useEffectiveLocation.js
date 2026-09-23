import { useAuth } from "../contexts/AuthContext.jsx";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useAddresses } from "./useAddressGate.js";

export function useEffectiveLocation() {
  const { isLoggedIn, authReady } = useAuth();
  const { location: geoLocation } = useLocation();
  const query = useAddresses({ enabled: isLoggedIn });

  const activeAddress = (query.data || []).find((address) => address.is_active);
  const addressCoords =
    activeAddress?.latitude && activeAddress?.longitude
      ? { lat: Number(activeAddress.latitude), lng: Number(activeAddress.longitude) }
      : null;

  const location = addressCoords || geoLocation;
  const isLoading = !authReady || (isLoggedIn && query.isLoading);

  return { location, addressCoords, geoLocation, isLoading };
}
