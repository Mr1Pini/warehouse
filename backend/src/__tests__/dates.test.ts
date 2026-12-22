import { businessDate, parseDateBoundary } from "../lib/dates";

describe("business day boundaries in Kyiv time", () => {
  it.each([
    ["2026-12-16", false, "2026-12-15T22:00:00.000Z"],
    ["2026-12-16", true, "2026-12-16T21:59:59.999Z"],
    ["2026-07-01", false, "2026-06-30T21:00:00.000Z"],
    ["2026-03-29", true, "2026-03-29T20:59:59.999Z"],
  ])("%s with endOfDay=%s starts at %s", (value, endOfDay, expected) => {
    const boundary = parseDateBoundary(value, endOfDay);

    expect(boundary.toISOString()).toBe(expected);
  });

  it("full timestamps are used as given", () => {
    const boundary = parseDateBoundary("2026-12-16T10:15:00.000Z", true);

    expect(boundary.toISOString()).toBe("2026-12-16T10:15:00.000Z");
  });

  it("a sale shortly after local midnight belongs to the new local day", () => {
    const day = businessDate(new Date("2026-12-15T22:30:00Z"));

    expect(day).toBe("2026-12-16");
  });

  it("malformed dates are rejected", () => {
    expect(() => parseDateBoundary("16.12.2026", false)).toThrow("Некоректний формат дати");
  });
});
