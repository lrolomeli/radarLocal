import { useState } from "react";
import { Clock, ChevronDown } from "lucide-react";
import { WEEK_DAYS, todayDayKey, daySchedule, scheduleLabel } from "../../utils/hours.js";

const BusinessHours = ({ hours, timezone }) => {
  const [open, setOpen] = useState(false);

  if (!hours?.enabled || !hours.schedules?.length) return null;

  const todayKey = todayDayKey(timezone);
  const todaySchedule = daySchedule(hours, todayKey);

  return (
    <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 text-left">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-ate-xs text-ate-text-secondary">
          <Clock size={12} className="shrink-0" />
          <span className="font-semibold text-ate-text-primary">Hoy:</span>
          <span className={todaySchedule ? "text-ate-text-primary" : "text-ate-text-hint"}>
            {scheduleLabel(todaySchedule)}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="ue-touch-target inline-flex items-center gap-1 rounded-ate-sm px-2 py-1 bg-transparent border-none text-ate-2xs font-semibold text-ate-text-link"
        >
          {open ? "Ocultar" : "Ver horarios"}
          <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <ul className="list-none p-0 m-0 mt-3 pt-3 border-t border-ate-border space-y-2">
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
      )}
    </div>
  );
};

export default BusinessHours;
