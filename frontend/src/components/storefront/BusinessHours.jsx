import { ChevronDown } from "lucide-react";
import { WEEK_DAYS, todayDayKey, daySchedule, scheduleLabel } from "../../utils/hours.js";

const hasHours = (hours) => Boolean(hours?.enabled && hours.schedules?.length);

const BusinessHours = ({ hours, timezone, open, onToggle }) => {
  if (!hasHours(hours)) return null;

  const todaySchedule = daySchedule(hours, todayDayKey(timezone));

  return (
    <button
      type="button"
      onClick={() => onToggle?.()}
      aria-expanded={open}
      aria-label="Ver horarios de la semana"
      className="inline-flex items-center gap-1 rounded-ate-pill bg-ate-bg-badge border border-ate-border px-2 py-0.5 text-ate-2xs font-semibold text-ate-text-secondary"
    >
      <span className={todaySchedule ? "text-ate-text-primary" : "text-ate-text-hint"}>
        {scheduleLabel(todaySchedule)}
      </span>
      <ChevronDown size={12} className={`transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
  );
};

export const BusinessHoursWeek = ({ hours, timezone }) => {
  if (!hasHours(hours)) return null;

  const todayKey = todayDayKey(timezone);

  return (
    <div className="w-full mt-3 text-left rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
      <ul className="list-none p-0 m-0 space-y-2">
        {WEEK_DAYS.map(({ key, label }) => {
          const schedule = daySchedule(hours, key);
          const isToday = key === todayKey;
          return (
            <li key={key} className="flex items-center justify-between gap-3 text-ate-xs">
              <span className={isToday ? "font-bold text-ate-text-primary" : "text-ate-text-secondary"}>
                {isToday ? `${label} · Hoy` : label}
              </span>
              <span className={schedule ? "text-ate-text-primary" : "text-ate-text-hint"}>
                {scheduleLabel(schedule)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default BusinessHours;
