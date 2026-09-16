import { ForbiddenError } from "../errors/AppError.js";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const DAY_LABELS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const EMPTY_HOURS = { enabled: false, schedules: [], dayScheduleIds: {} };

function normalizeHours(hours) {
  if (!hours || typeof hours !== "object") return { ...EMPTY_HOURS };
  return {
    enabled: Boolean(hours.enabled),
    schedules: Array.isArray(hours.schedules) ? hours.schedules : [],
    dayScheduleIds: hours.dayScheduleIds && typeof hours.dayScheduleIds === "object" ? hours.dayScheduleIds : {},
  };
}

function toMinutes(value, fallback) {
  const [h, m] = String(value || fallback).split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function localDate(timezone, date = new Date()) {
  const tz = timezone || "America/Mexico_City";
  try {
    return new Date(date.toLocaleString("en-US", { timeZone: tz }));
  } catch {
    return new Date(date.toLocaleString("en-US", { timeZone: "America/Mexico_City" }));
  }
}

function isWithinHours(hours, timezone, date = new Date()) {
  const bh = normalizeHours(hours);
  if (!bh.enabled || bh.schedules.length === 0) {
    return { open: true, dayLabel: null, schedule: null };
  }

  const localNow = localDate(timezone, date);
  const dayIndex = localNow.getDay();
  const todayKey = DAYS[dayIndex];
  const scheduleId = bh.dayScheduleIds[todayKey];
  if (!scheduleId) {
    return { open: false, dayLabel: DAY_LABELS[dayIndex], schedule: null };
  }

  const schedule = bh.schedules.find((s) => s.id === scheduleId);
  if (!schedule) {
    return { open: false, dayLabel: DAY_LABELS[dayIndex], schedule: null };
  }

  const currentMin = localNow.getHours() * 60 + localNow.getMinutes();
  const openMin = toMinutes(schedule.open, "09:00");
  const closeMin = toMinutes(schedule.close, "18:00");
  return {
    open: currentMin >= openMin && currentMin <= closeMin,
    dayLabel: DAY_LABELS[dayIndex],
    schedule,
  };
}

function validateBusinessHours(hours, timezone, date = new Date()) {
  const result = isWithinHours(hours, timezone, date);
  if (!result.open) {
    throw new ForbiddenError(
      "El negocio está cerrado por ahora. Vuelve en su horario de atención.",
      "outside_hours"
    );
  }
  return result;
}

export { normalizeHours, isWithinHours, validateBusinessHours, DAYS, DAY_LABELS };
export default { normalizeHours, isWithinHours, validateBusinessHours, DAYS, DAY_LABELS };