import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import HoursEditor from "../../components/hours/HoursEditor.jsx";
import Toggle from "../../ui/Toggle.jsx";
import { EMPTY_HOURS } from "../../utils/days.js";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const SchedulePage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const initialHours = { ...EMPTY_HOURS, ...(business.hours || {}) };
  const initialTimezone = business.timezone || "America/Mexico_City";
  const [hours, setHours] = useState(initialHours);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [saving, setSaving] = useState(false);
  const [baseline, setBaseline] = useState(() => ({
    hours: initialHours,
    timezone: initialTimezone,
  }));

  const hasChanges = JSON.stringify({ hours, timezone }) !== JSON.stringify(baseline);

  const save = async () => {
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { hours, timezone });
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      setBaseline({ hours, timezone });
      push("Horario actualizado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Horario</h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">Día sin horario = cerrado</p>
          </div>
          <Toggle
            active={Boolean(hours.enabled)}
            onToggle={(value) => setHours((h) => ({ ...h, enabled: value }))}
            label="Horario habilitado"
          />
        </div>
        {hours.enabled && (
          <HoursEditor
            hoursState={hours}
            onHoursChange={setHours}
            timezone={timezone}
            onTimezoneChange={setTimezone}
          />
        )}
      </div>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default SchedulePage;
