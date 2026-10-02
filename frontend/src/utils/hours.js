import { DAYS_OBJECT } from "./days.js";

const DEFAULT_TIMEZONE = "America/Mexico_City";

export const WEEK_DAYS = DAYS_OBJECT;

export const todayDayKey = (timezone = DEFAULT_TIMEZONE) => {
  const weekday = (tz) =>
    new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long" }).format(new Date());
  try {
    return weekday(timezone).toLowerCase();
  } catch {
    return weekday(DEFAULT_TIMEZONE).toLowerCase();
  }
};

export const daySchedule = (hours, dayKey) => {
  const scheduleId = hours?.dayScheduleIds?.[dayKey];
  if (!scheduleId) return null;
  return (hours?.schedules || []).find((schedule) => schedule.id === scheduleId) || null;
};

export const scheduleLabel = (schedule) =>
  schedule?.open && schedule?.close ? `${schedule.open} – ${schedule.close}` : "Cerrado";
