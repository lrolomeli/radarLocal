import { isWithinHours, normalizeHours, validateBusinessHours } from "../../src/services/hoursService.js";

const ALWAYS = {
  enabled: true,
  schedules: [{ id: "s1", open: "00:00", close: "23:59" }],
  dayScheduleIds: {
    sunday: "s1", monday: "s1", tuesday: "s1", wednesday: "s1",
    thursday: "s1", friday: "s1", saturday: "s1",
  },
};

describe("hoursService", () => {
  it("normaliza horarios vacíos o inválidos", () => {
    expect(normalizeHours(null)).toEqual({ enabled: false, schedules: [], dayScheduleIds: {} });
    expect(normalizeHours({ enabled: true, schedules: "x", dayScheduleIds: null })).toEqual({
      enabled: true,
      schedules: [],
      dayScheduleIds: {},
    });
  });

  it("considera abierto cuando el horario está deshabilitado", () => {
    expect(isWithinHours({ enabled: false }, "America/Mexico_City").open).toBe(true);
    expect(isWithinHours({}, "America/Mexico_City").open).toBe(true);
  });

  it("abre dentro del rango y cierra fuera", () => {
    const hours = {
      enabled: true,
      schedules: [{ id: "s1", open: "09:00", close: "18:00" }],
      dayScheduleIds: {
        sunday: "s1", monday: "s1", tuesday: "s1", wednesday: "s1",
        thursday: "s1", friday: "s1", saturday: "s1",
      },
    };
    const open = new Date("2026-03-10T18:00:00Z");
    expect(isWithinHours(hours, "America/Mexico_City", open).open).toBe(true);

    const closed = new Date("2026-03-10T04:00:00Z");
    expect(isWithinHours(hours, "America/Mexico_City", closed).open).toBe(false);
  });

  it("cerrado si el día no tiene horario asignado", () => {
    const hours = { ...ALWAYS, dayScheduleIds: { ...ALWAYS.dayScheduleIds, tuesday: undefined } };
    const tuesday = new Date("2026-03-10T18:00:00Z");
    const result = isWithinHours(hours, "America/Mexico_City", tuesday);
    expect(result.open).toBe(false);
    expect(result.schedule).toBeNull();
  });

  it("abierto todo el día con el horario completo", () => {
    const anyTime = new Date("2026-03-10T09:30:00Z");
    expect(isWithinHours(ALWAYS, "America/Mexico_City", anyTime).open).toBe(true);
  });

  it("validateBusinessHours no lanza con un horario válido", () => {
    expect(() => validateBusinessHours(ALWAYS, "America/Mexico_City")).not.toThrow();
  });
});
