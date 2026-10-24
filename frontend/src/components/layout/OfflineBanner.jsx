import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

const OfflineBanner = () => {
  const [offline, setOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false
  );

  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="fixed top-0 inset-x-0 z-[500] bg-ate-amber-bg border-b border-ate-border px-4 py-2 text-center text-ate-xs font-semibold text-ate-amber"
    >
      <span className="inline-flex items-center gap-1.5">
        <WifiOff size={14} aria-hidden="true" /> Sin conexión. Revisa tu red.
      </span>
    </div>
  );
};

export default OfflineBanner;
