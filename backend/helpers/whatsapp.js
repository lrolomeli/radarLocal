const appName = () => process.env.APP_NAME || "Ay! Te Encargo Delivery";

function driverTrainingLink(user = {}) {
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || "un cliente";
  const phone = user.phone ? ` (${user.phone})` : "";
  const text = encodeURIComponent(
    `Hola, soy ${name}${phone} y quiero ser repartidor de ${appName()}.`
  );

  const configured = (process.env.DRIVER_WHATSAPP_LINK || "").trim();
  if (configured && !configured.startsWith("CHANGE_ME")) {
    return `${configured}${configured.includes("?") ? "&" : "?"}text=${text}`;
  }

  const number = (process.env.DRIVER_WHATSAPP_PHONE || "").replace(/\D/g, "");
  return `https://wa.me/${number}?text=${text}`;
}

export { driverTrainingLink };
export default { driverTrainingLink };
