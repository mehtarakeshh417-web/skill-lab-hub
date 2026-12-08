/** Class and section labels are stored in mixed forms ("5" / "Class 5", "A" / "Section A"); compare them normalised. */
export const normalizeRosterLabel = (v: string | null | undefined) =>
  (v ?? "").toLowerCase().replace(/\b(class|grade|section|sec)\b/g, "").replace(/[^a-z0-9]/g, "");

export const sameClassSection = (
  a: { className: string | null | undefined; section: string | null | undefined },
  b: { className: string | null | undefined; section: string | null | undefined },
) =>
  normalizeRosterLabel(a.className) === normalizeRosterLabel(b.className) &&
  normalizeRosterLabel(a.section) === normalizeRosterLabel(b.section);
