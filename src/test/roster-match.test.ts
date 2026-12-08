import { describe, expect, it } from "vitest";
import { sameClassSection } from "@/lib/roster-match";

describe("whole-class targeting matches students across label formats", () => {
  it("matches 'Class 5 / Section A' with a student stored as '5 / A'", () => {
    expect(sameClassSection({ className: "Class 5", section: "Section A" }, { className: "5", section: "A" })).toBe(true);
  });
  it("does not match a different section", () => {
    expect(sameClassSection({ className: "Class 5", section: "A" }, { className: "5", section: "B" })).toBe(false);
  });
  it("does not match a different class", () => {
    expect(sameClassSection({ className: "Class 5", section: "A" }, { className: "Class 6", section: "A" })).toBe(false);
  });
});
