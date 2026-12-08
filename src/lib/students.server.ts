import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { StudentCreateInput } from "./students.schema";

type AuthedClient = SupabaseClient<Database>;

export type StudentRecord = {
  id: string;
  userId: string;
  schoolId: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  rollNumber: string;
  className: string;
  section: string;
  gender: string;
  dateOfBirth: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  status: string;
  createdAt: string;
};

function toRecord(row: Database["public"]["Tables"]["students"]["Row"]): StudentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    schoolId: row.school_id,
    fullName: row.full_name,
    username: row.username,
    email: row.email,
    phone: row.phone ?? "",
    rollNumber: row.roll_number ?? "",
    className: row.class_name ?? "",
    section: row.section ?? "",
    gender: row.gender ?? "",
    dateOfBirth: row.date_of_birth ?? "",
    guardianName: row.guardian_name ?? "",
    guardianPhone: row.guardian_phone ?? "",
    address: row.address ?? "",
    status: row.status,
    createdAt: row.created_at,
  };
}

async function getSchoolForActor(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("schools")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Only signed-in Schools can manage students.");
  return data;
}

async function usernameTaken(username: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [a, b, c, d, e] = await Promise.all([
    supabaseAdmin.from("students").select("id").ilike("username", username).maybeSingle(),
    supabaseAdmin.from("teachers").select("id").ilike("username", username).maybeSingle(),
    supabaseAdmin.from("profiles").select("id").ilike("username", username).maybeSingle(),
    supabaseAdmin.from("schools").select("id").ilike("username", username).maybeSingle(),
    supabaseAdmin.from("sales_reps").select("id").ilike("username", username).maybeSingle(),
  ]);
  return Boolean(a.data || b.data || c.data || d.data || e.data);
}

/** jane.doe3417 — readable, name-derived, unique across every portal account. */
function usernameSeed(fullName: string): string {
  const slug = fullName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, "")
    .replace(/\s+/g, ".")
    .replace(/\.+/g, ".")
    .replace(/^\.|\.$/g, "")
    .slice(0, 24);
  return slug || "student";
}

/** Standard login: first+last name plus class number, e.g. "aaravsharma5"; duplicates get _1, _2 … */
async function generateUniqueUsername(fullName: string, className: string | null | undefined): Promise<string> {
  const name = usernameSeed(fullName).replace(/\./g, "").slice(0, 20) || "student";
  const cls = (className ?? "").match(/\d+/)?.[0] ?? "";
  const base = `${name}${cls}`;
  if (!(await usernameTaken(base))) return base;
  for (let n = 1; n < 200; n++) {
    const candidate = `${base}_${n}`;
    if (!(await usernameTaken(candidate))) return candidate;
  }
  throw new Error("Could not generate a unique username. Please try again.");
}

/** Simple, easy to say out loud: Firstname@ + 3 digits, e.g. "Aarav@482". */
function generatePassword(fullName: string): string {
  const first = (fullName.trim().split(/\s+/)[0] ?? "").replace(/[^a-zA-Z]/g, "").slice(0, 12) || "Student";
  const cap = first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  const digits = String(100 + Math.floor(Math.random() * 900));
  return `${cap.length >= 3 ? cap : cap + "Std"}@${digits}`;
}

async function provisionStudent(
  input: StudentCreateInput,
  schoolId: string,
  actorUserId: string,
): Promise<{ record: StudentRecord; password: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { encryptSecret } = await import("./registrations.server");
  const username = await generateUniqueUsername(input.fullName, input.className);
  const password = generatePassword(input.fullName);
  const loginEmail = `${username}@avartan.app`;
  const contactEmail = input.email.trim().toLowerCase();

  const created = await supabaseAdmin.auth.admin.createUser({
    email: loginEmail,
    password,
    email_confirm: true,
    user_metadata: {
      username,
      full_name: input.fullName.trim(),
      school_id: schoolId,
    },
  });
  if (created.error || !created.data.user) {
    throw new Error(created.error?.message ?? "Could not create student login.");
  }
  const userId = created.data.user.id;

  try {
    const roleInsert = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "student" });
    if (roleInsert.error) throw new Error(roleInsert.error.message);

    const insert = await supabaseAdmin
      .from("students")
      .insert({
        user_id: userId,
        school_id: schoolId,
        full_name: input.fullName.trim(),
        username,
        email: contactEmail,
        phone: input.phone?.trim() || null,
        roll_number: input.rollNumber?.trim() || null,
        class_name: input.className?.trim() || null,
        section: input.section?.trim() || null,
        gender: input.gender?.trim() || null,
        date_of_birth: input.dateOfBirth?.trim() || null,
        guardian_name: input.guardianName?.trim() || null,
        guardian_phone: input.guardianPhone?.trim() || null,
        address: input.address?.trim() || null,
        status: input.status,
        created_by: actorUserId,
        initial_password_enc: encryptSecret(password),
      })
      .select("*")
      .single();
    if (insert.error) throw new Error(insert.error.message);
    return { record: toRecord(insert.data), password };
  } catch (error) {
    await supabaseAdmin.auth.admin.deleteUser(userId);
    throw error;
  }
}

export type CreatedStudent = StudentRecord & { generatedPassword: string };

export async function createStudentForSchool(
  input: StudentCreateInput,
  _actorSupabase: AuthedClient,
  actorUserId: string,
): Promise<CreatedStudent> {
  const school = await getSchoolForActor(actorUserId);
  const { record: rec, password } = await provisionStudent(input, school.id, actorUserId);
  const { writeAudit } = await import("./security.server");
  await writeAudit({
    actorUserId,
    action: "student.create",
    module: "Students",
    entityType: "student",
    entityId: rec.userId,
    entityLabel: rec.fullName,
    targetUserId: rec.userId,
    targetRole: "student",
    newValue: { username: rec.username, fullName: rec.fullName, schoolId: school.id },
    remarks: "Student account created with a system-generated login",
  });
  return { ...rec, generatedPassword: password };
}

export type BulkResult = {
  createdCount: number;
  created: CreatedStudent[];
  errors: Array<{ row: number; field?: string; message: string }>;
};

export async function bulkCreateStudentsForSchool(
  inputs: StudentCreateInput[],
  _actorSupabase: AuthedClient,
  actorUserId: string,
): Promise<BulkResult> {
  const school = await getSchoolForActor(actorUserId);
  const { writeAudit } = await import("./security.server");

  const created: CreatedStudent[] = [];
  for (let i = 0; i < inputs.length; i++) {
    try {
      const { record, password } = await provisionStudent(inputs[i], school.id, actorUserId);
      created.push({ ...record, generatedPassword: password });
    } catch (e) {
      // Roll back everything created in this batch
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await Promise.all(
        created.map((c) => supabaseAdmin.auth.admin.deleteUser(c.userId).catch(() => null)),
      );
      await writeAudit({
        actorUserId,
        action: "student.bulk_upload",
        module: "Students",
        entityType: "student_batch",
        entityLabel: `${inputs.length} rows`,
        status: "failure",
        remarks: `Bulk upload rolled back at row ${i + 2}: ${e instanceof Error ? e.message : "unknown error"}`,
      });
      return {
        createdCount: 0,
        created: [],
        errors: [
          {
            row: i + 2,
            message: e instanceof Error ? e.message : "Failed to create student",
          },
        ],
      };
    }
  }
  await writeAudit({
    actorUserId,
    action: "student.bulk_upload",
    module: "Students",
    entityType: "student_batch",
    entityLabel: `${created.length} students`,
    newValue: { createdCount: created.length, usernames: created.map((c) => c.username).slice(0, 100), schoolId: school.id },
    remarks: `Bulk upload created ${created.length} student account${created.length === 1 ? "" : "s"}`,
  });
  return { createdCount: created.length, created, errors: [] };
}

export async function listStudentsForSchoolActor(
  _actorSupabase: AuthedClient,
  actorUserId: string,
) {
  const school = await getSchoolForActor(actorUserId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("students")
    .select("*")
    .eq("school_id", school.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return {
    schoolId: school.id,
    schoolName: school.name,
    students: (data ?? []).map(toRecord),
  };
}
export type StudentCredentials = {
  studentId: string;
  fullName: string;
  username: string;
  password: string | null;
  note: string | null;
};

/**
 * Reveals a student's login for the owning school or the teacher the student is
 * mapped to (by class/section or a direct assignment). Everyone else is refused.
 */
export async function getStudentCredentialsForActor(
  studentId: string,
  actorSupabase: AuthedClient,
  actorUserId: string,
): Promise<StudentCredentials> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: student, error } = await supabaseAdmin
    .from("students")
    .select("id, school_id, full_name, username, initial_password_enc")
    .eq("id", studentId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!student) throw new Error("Student not found.");

  const school = await supabaseAdmin
    .from("schools")
    .select("id")
    .eq("user_id", actorUserId)
    .maybeSingle();
  let allowed = Boolean(school.data && school.data.id === student.school_id);

  if (!allowed) {
    const { getTeacherWorkspaceForActor } = await import("./classes.server");
    try {
      const workspace = await getTeacherWorkspaceForActor(actorSupabase, actorUserId);
      allowed = workspace.students.some((s) => s.id === student.id);
    } catch {
      allowed = false;
    }
  }
  if (!allowed) throw new Error("You are not allowed to view this student's login details.");

  let password: string | null = null;
  let note: string | null = null;
  if (student.initial_password_enc) {
    try {
      const { decryptSecret } = await import("./registrations.server");
      password = decryptSecret(student.initial_password_enc);
    } catch {
      note = "The stored password could not be read.";
    }
  } else {
    note = "This account was created before automatic logins, so its password is not recoverable.";
  }

  const { writeAudit } = await import("./security.server");
  await writeAudit({
    actorUserId,
    action: "student.credentials_view",
    module: "Students",
    entityType: "student",
    entityId: student.id,
    entityLabel: student.full_name,
    remarks: "Student login details revealed",
  });

  return {
    studentId: student.id,
    fullName: student.full_name,
    username: student.username,
    password,
    note,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Teacher-created students: saved to the live records, scoped to the teacher's
// own school and allocated class sections, and linked to the teacher directly.
// ─────────────────────────────────────────────────────────────────────────────
export type TeacherStudentInput = { fullName: string; className: string; section: string; rollNumber?: string };

const normKey = (v: string | null | undefined) =>
  (v ?? "").toLowerCase().replace(/\b(class|grade|section|sec)\b/g, "").replace(/[^a-z0-9]/g, "");

export async function createStudentsForTeacher(
  inputs: TeacherStudentInput[],
  actorUserId: string,
): Promise<BulkResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: teacher, error } = await supabaseAdmin
    .from("teachers")
    .select("id, school_id, full_name")
    .eq("user_id", actorUserId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!teacher) throw new Error("Only signed-in teachers can add students here.");

  const { data: sections, error: secErr } = await supabaseAdmin
    .from("class_sections")
    .select("class_name, section_name")
    .eq("school_id", teacher.school_id)
    .eq("teacher_id", teacher.id);
  if (secErr) throw new Error(secErr.message);
  const allowed = new Map(
    (sections ?? []).map((s) => [`${normKey(s.class_name)}::${normKey(s.section_name)}`, s]),
  );

  const errors: BulkResult["errors"] = [];
  inputs.forEach((s, i) => {
    if (!s.fullName.trim()) errors.push({ row: i + 1, field: "fullName", message: "Name is required" });
    else if (!allowed.has(`${normKey(s.className)}::${normKey(s.section)}`))
      errors.push({ row: i + 1, field: "class", message: `${s.className} ${s.section} is not one of your classes` });
  });
  if (errors.length) return { createdCount: 0, created: [], errors };

  const { writeAudit } = await import("./security.server");
  const created: CreatedStudent[] = [];
  for (let i = 0; i < inputs.length; i++) {
    const s = inputs[i]!;
    const sec = allowed.get(`${normKey(s.className)}::${normKey(s.section)}`)!;
    try {
      const { record, password } = await provisionStudent(
        {
          fullName: s.fullName.trim(),
          email: "",
          phone: "",
          rollNumber: s.rollNumber?.trim() ?? "",
          className: sec.class_name,
          section: sec.section_name,
          gender: "",
          dateOfBirth: "",
          guardianName: "",
          guardianPhone: "",
          address: "",
          status: "active",
        },
        teacher.school_id,
        actorUserId,
      );
      await supabaseAdmin.from("student_teacher_assignments").insert({
        school_id: teacher.school_id,
        teacher_id: teacher.id,
        student_id: record.id,
      });
      created.push({ ...record, generatedPassword: password });
    } catch (e) {
      errors.push({ row: i + 1, message: e instanceof Error ? e.message : "Failed to create student" });
    }
  }
  await writeAudit({
    actorUserId,
    action: created.length === 1 ? "student.create" : "student.bulk_upload",
    module: "Students",
    entityType: created.length === 1 ? "student" : "student_batch",
    entityLabel: created.length === 1 ? created[0]!.fullName : `${created.length} students`,
    status: errors.length && !created.length ? "failure" : "success",
    newValue: { createdCount: created.length, teacherId: teacher.id, schoolId: teacher.school_id },
    remarks: `Teacher added ${created.length} student account${created.length === 1 ? "" : "s"}${errors.length ? `; ${errors.length} failed` : ""}`,
  });
  return { createdCount: created.length, created, errors };
}

/** Login details for every student mapped to the signed-in teacher (for the CSV export). */
export async function listTeacherStudentCredentials(actorSupabase: AuthedClient, actorUserId: string) {
  const { getTeacherWorkspaceForActor } = await import("./classes.server");
  const { decryptSecret } = await import("./registrations.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const workspace = await getTeacherWorkspaceForActor(actorSupabase, actorUserId);
  const ids = workspace.students.map((s) => s.id);
  if (ids.length === 0) return [];
  const { data, error } = await supabaseAdmin
    .from("students")
    .select("id, full_name, class_name, section, roll_number, username, email, initial_password_enc")
    .in("id", ids)
    .order("class_name")
    .order("full_name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((s) => {
    let password = "";
    if (s.initial_password_enc) {
      try { password = decryptSecret(s.initial_password_enc); } catch { password = ""; }
    }
    return {
      fullName: s.full_name,
      className: s.class_name ?? "",
      section: s.section ?? "",
      rollNumber: s.roll_number ?? "",
      username: s.username,
      email: s.email,
      password,
    };
  });
}
