export const DRIVER_MAX_LEVEL = 150;

const TIERS = [
  {
    key: "legend",
    label: "Leyenda",
    min: 150,
    max: 150,
    badgeClass: "bg-ate-tier-legend",
    textClass: "text-ate-tier-legend",
  },
  {
    key: "platinum",
    label: "Platino",
    min: 100,
    max: 149,
    badgeClass: "bg-ate-tier-platinum",
    textClass: "text-ate-tier-platinum",
  },
  {
    key: "gold",
    label: "Oro",
    min: 60,
    max: 99,
    badgeClass: "bg-ate-tier-gold",
    textClass: "text-ate-tier-gold",
  },
  {
    key: "silver",
    label: "Plata",
    min: 30,
    max: 59,
    badgeClass: "bg-ate-tier-silver",
    textClass: "text-ate-tier-silver",
  },
  {
    key: "bronze",
    label: "Bronce",
    min: 12,
    max: 29,
    badgeClass: "bg-ate-tier-bronze",
    textClass: "text-ate-tier-bronze",
  },
];

export const driverLevelTier = (level) => {
  const value = Number(level);
  if (!Number.isFinite(value) || value < 12) return null;
  return TIERS.find((tier) => value >= tier.min && value <= tier.max) || TIERS[0];
};

export default { DRIVER_MAX_LEVEL, driverLevelTier };
