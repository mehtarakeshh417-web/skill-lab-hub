import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

export type PickerStudent = {
  id: string;
  full_name: string;
  class_name: string | null;
  section: string | null;
  roll_number?: string | null;
};

/** Checkbox list of the teacher's own students with search, class filter, Select all and Clear. */
export function StudentPicker({
  students,
  selected,
  onChange,
}: {
  students: PickerStudent[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [cls, setCls] = useState("");
  const classes = useMemo(
    () =>
      Array.from(new Set(students.map((s) => [s.class_name, s.section].filter(Boolean).join(" · ")).filter(Boolean))).sort(),
    [students],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const label = [s.class_name, s.section].filter(Boolean).join(" · ");
      if (cls && label !== cls) return false;
      if (!q) return true;
      return `${s.full_name} ${s.roll_number ?? ""}`.toLowerCase().includes(q);
    });
  }, [students, query, cls]);
  const chosen = new Set(selected);

  if (students.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        No students in your classes yet. Students added by your school (or from your Students tab) appear here automatically.
      </div>
    );
  }

  const toggle = (id: string, on: boolean) =>
    onChange(on ? Array.from(new Set([...selected, id])) : selected.filter((x) => x !== id));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search students"
            placeholder="Search by name or roll number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter by class"
          value={cls}
          onChange={(e) => setCls(e.target.value)}
          className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
        >
          <option value="">All my classes</option>
          {classes.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{selected.length} of {students.length} selected</span>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange(Array.from(new Set([...selected, ...visible.map((s) => s.id)])))}
          >
            Select all
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange([])}>
            Clear
          </Button>
        </div>
      </div>
      <div className="max-h-72 space-y-1 overflow-y-auto rounded-2xl border p-2">
        {visible.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">No students match your search.</div>
        ) : (
          visible.map((s) => (
            <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-xl p-2 hover:bg-muted">
              <Checkbox checked={chosen.has(s.id)} onCheckedChange={(v) => toggle(s.id, v === true)} aria-label={s.full_name} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{s.full_name}</div>
                <div className="text-xs text-muted-foreground">
                  {[s.class_name, s.section].filter(Boolean).join(" · ") || "No class"}
                  {s.roll_number ? ` · Roll ${s.roll_number}` : ""}
                </div>
              </div>
            </label>
          ))
        )}
      </div>
    </div>
  );
}
