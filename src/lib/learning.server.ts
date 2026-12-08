import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Client = SupabaseClient<Database>;

export async function getTeacherForUser(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from("teachers")
    .select("id, school_id, full_name, username")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("You must be signed in as a teacher.");
  return data;
}

export async function getStudentForUser(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from("students")
    .select("id, school_id, full_name, username, class_name, section")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("You must be signed in as a student.");
  return data;
}

export async function notify(
  userIds: string[],
  type: string,
  title: string,
  message: string,
  link?: string,
) {
  if (userIds.length === 0) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows = userIds.map((uid) => ({
    user_id: uid,
    type,
    title,
    message,
    link: link ?? null,
  }));
  const { error } = await supabaseAdmin.from("notifications").insert(rows);
  if (error) console.error("[notify]", error.message);
}

/** Resolve the set of student rows (id + user_id) targeted by an assignment/quiz spec. */
/**
 * The teacher's own roster: class/sections assigned to them plus students in
 * those sections or directly mapped to them. Used for every teacher targeting UI.
 */
export async function teacherRoster(teacher: { id: string; school_id: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const norm = (v: string | null | undefined) =>
    (v ?? "").toLowerCase().replace(/\b(class|grade|section|sec)\b/g, "").replace(/[^a-z0-9]/g, "");
  const [secRes, stuRes, mapRes] = await Promise.all([
    supabaseAdmin.from("class_sections").select("class_name, section_name")
      .eq("school_id", teacher.school_id).eq("teacher_id", teacher.id),
    supabaseAdmin.from("students").select("id, full_name, roll_number, class_name, section")
      .eq("school_id", teacher.school_id).eq("status", "active")
      .order("class_name").order("full_name"),
    supabaseAdmin.from("student_teacher_assignments").select("student_id")
      .eq("school_id", teacher.school_id).eq("teacher_id", teacher.id),
  ]);
  if (secRes.error) throw new Error(secRes.error.message);
  if (stuRes.error) throw new Error(stuRes.error.message);
  if (mapRes.error) throw new Error(mapRes.error.message);
  const sections = (secRes.data ?? []).map((s) => ({ class_name: s.class_name, section: s.section_name }));
  const keys = new Set(sections.map((s) => `${norm(s.class_name)}::${norm(s.section)}`));
  const direct = new Set((mapRes.data ?? []).map((r) => r.student_id));
  const students = (stuRes.data ?? []).filter(
    (s) => direct.has(s.id) || keys.has(`${norm(s.class_name)}::${norm(s.section)}`),
  );
  return { sections, students };
}

export async function resolveTargetStudents(
  schoolId: string,
  target: {
    kind: "students" | "class";
    studentIds?: string[];
    className?: string | null;
    section?: string | null;
  },
  teacher?: { id: string; school_id: string },
): Promise<Array<{ id: string; user_id: string }>> {
  const all = await resolveSchoolTargets(schoolId, target);
  if (!teacher) return all;
  const { students } = await teacherRoster(teacher);
  const allowed = new Set(students.map((s) => s.id));
  return all.filter((s) => allowed.has(s.id));
}

async function resolveSchoolTargets(
  schoolId: string,
  target: { kind: "students" | "class"; studentIds?: string[]; className?: string | null; section?: string | null },
): Promise<Array<{ id: string; user_id: string }>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (target.kind === "students") {
    if (!target.studentIds || target.studentIds.length === 0) return [];
    const { data, error } = await supabaseAdmin
      .from("students")
      .select("id, user_id")
      .eq("school_id", schoolId)
      .in("id", target.studentIds);
    if (error) throw new Error(error.message);
    return data ?? [];
  }
  // Class names and sections are stored in mixed forms ("5" / "Class 5", "A" / "Section A"),
  // so match them normalised rather than with exact equality.
  const { normalizeRosterLabel: norm } = await import("./roster-match");
  const { data, error } = await supabaseAdmin
    .from("students")
    .select("id, user_id, class_name, section")
    .eq("school_id", schoolId)
    .eq("status", "active");
  if (error) throw new Error(error.message);
  return (data ?? [])
    .filter((s) => !target.className || norm(s.class_name) === norm(target.className))
    .filter((s) => !target.section || norm(s.section) === norm(target.section))
    .map((s) => ({ id: s.id, user_id: s.user_id }));
}