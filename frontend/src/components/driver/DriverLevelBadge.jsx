import { Award, Crown, Gem, Medal, Shield } from "lucide-react";
import { driverLevelTier } from "../../utils/driverLevel.js";

const ICONS = {
  bronze: Medal,
  silver: Shield,
  gold: Award,
  platinum: Gem,
  legend: Crown,
};

const DriverLevelBadge = ({ level, className = "" }) => {
  const tier = driverLevelTier(level);
  if (!tier) return null;
  const Icon = ICONS[tier.key];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-ate-pill px-2 py-0.5 text-ate-3xs font-bold text-white ${tier.badgeClass} ${className}`}
      aria-label={`Nivel ${level}, rango ${tier.label}`}
    >
      <Icon size={11} aria-hidden="true" />
      {tier.label}
    </span>
  );
};

export default DriverLevelBadge;
