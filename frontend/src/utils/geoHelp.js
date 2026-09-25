const HELP = {
  ios: {
    title: "Activa la ubicación en tu iPhone",
    steps: [
      "Abre Ajustes → Privacidad y seguridad → Localización y actívala.",
      "En Localización, permite el acceso a Safari.",
      "Vuelve aquí y toca «Usar mi ubicación» otra vez.",
    ],
  },
  android: {
    title: "Activa la ubicación en tu Android",
    steps: [
      "Abre Ajustes → Ubicación y actívala.",
      "En Chrome, toca el candado junto a la dirección → Permisos → Ubicación → Permitir.",
      "Vuelve aquí y toca «Usar mi ubicación» otra vez.",
    ],
  },
  other: {
    title: "Activa la ubicación en tu navegador",
    steps: [
      "Permite el acceso a la ubicación para este sitio.",
      "Vuelve aquí y toca «Usar mi ubicación» otra vez.",
    ],
  },
};

export const detectGeoPlatform = () => {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
};

export const geoPermissionHelp = (platform = detectGeoPlatform()) => HELP[platform] || HELP.other;
