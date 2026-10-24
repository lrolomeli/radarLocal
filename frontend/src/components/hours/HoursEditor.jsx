import { DAYS_OBJECT as DAYS, TIMEZONES } from "../../utils/days.js";

const CLOSED_OPTION = "__closed__";

const inputClass =
  "flex-1 py-2 px-2.5 rounded-ate-sm border border-ate-border text-ate-xs box-border outline-none bg-ate-bg-badge focus:border-ate-border-strong transition-colors";

const HoursEditor = ({ hoursState, onHoursChange, timezone, onTimezoneChange }) => {
  const { schedules, dayScheduleIds } = hoursState;
  const scheduleOptions = schedules.map((s) => ({ value: s.id, label: `${s.open}-${s.close}` }));

  const updateSchedule = (id, field, value) => {
    onHoursChange({
      ...hoursState,
      schedules: hoursState.schedules.map((s) => (s.id === id ? { ...s, [field]: value } : s)),
    });
  };

  const removeSchedule = (id) => {
    onHoursChange({
      ...hoursState,
      schedules: hoursState.schedules.filter((s) => s.id !== id),
      dayScheduleIds: Object.fromEntries(
        Object.entries(hoursState.dayScheduleIds).map(([day, sid]) => [day, sid === id ? null : sid])
      ),
    });
  };

  const addSchedule = () => {
    const newId = `s${Date.now()}`;
    onHoursChange({
      ...hoursState,
      schedules: [...hoursState.schedules, { id: newId, open: "09:00", close: "18:00" }],
    });
  };

  const assignDay = (day, scheduleId) => {
    onHoursChange({
      ...hoursState,
      dayScheduleIds: {
        ...hoursState.dayScheduleIds,
        [day]: scheduleId === CLOSED_OPTION ? null : scheduleId,
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-ate-sm font-semibold text-ate-text-primary">Zona horaria</span>
        <select
          value={timezone || "America/Mexico_City"}
          onChange={(e) => onTimezoneChange?.(e.target.value)}
          className="py-2 px-2.5 rounded-ate-sm border border-ate-border text-ate-xs outline-none bg-ate-bg-badge focus:border-ate-border-strong cursor-pointer"
        >
          {TIMEZONES.map((tz) => (
            <option key={tz.value} value={tz.value}>
              {tz.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-ate-sm font-semibold text-ate-text-primary">Horarios definidos</span>
        {schedules.length === 0 && (
          <span className="text-ate-xs text-ate-text-hint italic">No hay horarios. Agrega uno abajo.</span>
        )}
        {schedules.map((s) => (
          <div key={s.id} className="flex items-center gap-2 bg-ate-bg-badge rounded-ate-sm p-2.5">
            <span className="text-ate-xs font-semibold text-ate-text-primary w-16 shrink-0">Horario</span>
            <input
              type="time"
              value={s.open}
              onChange={(e) => updateSchedule(s.id, "open", e.target.value)}
              className={inputClass}
              aria-label="Hora de apertura"
            />
            <span className="text-ate-xs text-ate-text-secondary">—</span>
            <input
              type="time"
              value={s.close}
              onChange={(e) => updateSchedule(s.id, "close", e.target.value)}
              className={inputClass}
              aria-label="Hora de cierre"
            />
            <button
              type="button"
              onClick={() => removeSchedule(s.id)}
              aria-label="Eliminar horario"
              className="bg-transparent border-none text-ate-text-secondary text-ate-lg cursor-pointer p-1 select-none"
            >
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addSchedule}
          className="self-start bg-transparent border border-dashed border-ate-border rounded-ate-sm px-4 py-2 text-xs text-ate-text-link cursor-pointer select-none"
        >
          + Agregar horario
        </button>
      </div>

      {schedules.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-ate-sm font-semibold text-ate-text-primary">Días de la semana</span>
          {DAYS.map(({ key, label }) => (
            <div key={key} className="flex items-center gap-2">
              <span className="text-ate-xs font-semibold text-ate-text-primary w-20 shrink-0">{label}</span>
              <select
                value={dayScheduleIds?.[key] || CLOSED_OPTION}
                onChange={(e) => assignDay(key, e.target.value)}
                className="flex-1 py-2 px-2.5 rounded-ate-sm border border-ate-border text-ate-xs outline-none bg-ate-bg-badge cursor-pointer"
                aria-label={`Horario de ${label}`}
              >
                <option value={CLOSED_OPTION}>Cerrado</option>
                {scheduleOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HoursEditor;