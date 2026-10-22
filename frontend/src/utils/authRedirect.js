const isSafePath = (value) =>
  typeof value === "string" &&
  value.startsWith("/") &&
  !value.startsWith("//") &&
  !value.startsWith("/auth/");

export const readFrom = (location, fallback = "/") => {
  const stateFrom = location?.state?.from;
  const queryFrom = new URLSearchParams(location?.search || "").get("next");
  const candidate = stateFrom || queryFrom;
  return isSafePath(candidate) ? candidate : fallback;
};
