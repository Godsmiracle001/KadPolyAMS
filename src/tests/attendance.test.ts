import { describe, it, expect } from "vitest";
import {
  percentage,
  attendanceStatus,
  aggregate,
  assertRegister,
} from "../lib/attendance";
import { settingsInput, studentInput, sessionInput } from "../lib/validation";
describe("Attendance calculation", () => {
  it.each([
    [9, 12, 75],
    [12, 12, 100],
    [0, 12, 0],
    [0, 0, null],
  ])("%i of %i gives %s", (a, h, value) =>
    expect(percentage(a, h)).toBe(value),
  );
  it("uses weighted totals instead of averaging percentages", () =>
    expect(
      aggregate([
        { held: 12, attended: 9 },
        { held: 2, attended: 2 },
      ]),
    ).toEqual({ held: 14, attended: 11, percentage: 78.57 }));
  it.each([
    [74.99, "Below Threshold"],
    [75, "Warning"],
    [79.99, "Warning"],
    [80, "Meets Threshold"],
    [null, "Not Available"],
  ] as const)("classifies %s correctly", (value, status) =>
    expect(attendanceStatus(value, 75, 5)).toBe(status),
  );
  it("uses configured values", () =>
    expect(attendanceStatus(85, 90, 5)).toBe("Below Threshold"));
  it("requires every eligible student exactly once", () => {
    expect(() =>
      assertRegister(["a", "b"], [{ studentId: "a", status: "PRESENT" }]),
    ).toThrow();
    expect(() =>
      assertRegister(
        ["a"],
        [
          { studentId: "a", status: "PRESENT" },
          { studentId: "a", status: "ABSENT" },
        ],
      ),
    ).toThrow();
    expect(() =>
      assertRegister(["a"], [{ studentId: "b", status: "PRESENT" }]),
    ).toThrow();
    expect(() =>
      assertRegister(["a"], [{ studentId: "a", status: "PRESENT" }]),
    ).not.toThrow();
  });
});
describe("Input validation", () => {
  it.each([0, 101, -1])("rejects threshold %i", (minimumPercentage) =>
    expect(
      settingsInput.safeParse({
        departmentId: "d",
        minimumPercentage,
        warningMargin: 0,
      }).success,
    ).toBe(false),
  );
  it("accepts threshold boundaries", () => {
    for (const minimumPercentage of [1, 100])
      expect(
        settingsInput.safeParse({
          departmentId: "d",
          minimumPercentage,
          warningMargin: 0,
        }).success,
      ).toBe(true);
  });
  it("rejects impossible warning ranges", () =>
    expect(
      settingsInput.safeParse({
        departmentId: "d",
        minimumPercentage: 98,
        warningMargin: 5,
      }).success,
    ).toBe(false));
  it("requires a strong student password", () =>
    expect(
      studentInput.safeParse({
        fullName: "Demo User",
        username: "demo",
        password: "short",
        matricNumber: "DEMO/01",
        departmentId: "d",
        level: "ND 1",
      }).success,
    ).toBe(false));
  it("requires consecutive academic years", () => {
    expect(
      sessionInput.safeParse({ sessionName: "2025/2027", isActive: false })
        .success,
    ).toBe(false);
    expect(
      sessionInput.safeParse({ sessionName: "2025/2026", isActive: true })
        .success,
    ).toBe(true);
  });
});
