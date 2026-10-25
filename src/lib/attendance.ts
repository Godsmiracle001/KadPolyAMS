export function percentage(attended: number, held: number): number | null {
  return held === 0 ? null : Math.round((attended / held) * 10000) / 100;
}
export function attendanceStatus(
  value: number | null,
  minimum: number,
  margin: number,
) {
  if (value === null) return "Not Available";
  if (value < minimum) return "Below Threshold";
  if (value < minimum + margin) return "Warning";
  return "Meets Threshold";
}
export function aggregate(rows: { held: number; attended: number }[]) {
  const held = rows.reduce((s, r) => s + r.held, 0),
    attended = rows.reduce((s, r) => s + r.attended, 0);
  return { held, attended, percentage: percentage(attended, held) };
}
export function assertRegister(
  eligible: string[],
  marks: { studentId: string; status: string }[],
) {
  const ids = new Set(marks.map((m) => m.studentId));
  if (
    ids.size !== marks.length ||
    ids.size !== eligible.length ||
    eligible.some((id) => !ids.has(id)) ||
    marks.some((m) => !["PRESENT", "ABSENT"].includes(m.status))
  )
    throw new Error("Every eligible student must be marked exactly once.");
}
