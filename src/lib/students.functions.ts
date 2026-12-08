import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { studentBulkSchema, studentCreateSchema } from "./students.schema";
import {
  bulkCreateStudentsForSchool,
  createStudentForSchool,
  createStudentsForTeacher,
  listTeacherStudentCredentials,
  getStudentCredentialsForActor,
  listStudentsForSchoolActor,
} from "./students.server";

export const createStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => studentCreateSchema.parse(data))
  .handler(async ({ data, context }) => createStudentForSchool(data, context.supabase, context.userId));

export const bulkCreateStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => studentBulkSchema.parse(data))
  .handler(async ({ data, context }) =>
    bulkCreateStudentsForSchool(data.students, context.supabase, context.userId),
  );

export const listMySchoolStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => listStudentsForSchoolActor(context.supabase, context.userId));
export const getStudentCredentials = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ studentId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) =>
    getStudentCredentialsForActor(data.studentId, context.supabase, context.userId),
  );

export const createStudentsAsTeacher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({
      students: z.array(z.object({
        fullName: z.string().trim().min(2, "Full name is required").max(140),
        className: z.string().trim().min(1).max(60),
        section: z.string().trim().min(1).max(30),
        rollNumber: z.string().trim().max(60).optional(),
      })).min(1).max(500),
    }).parse(data),
  )
  .handler(async ({ data, context }) => createStudentsForTeacher(data.students, context.userId));

export const getMyStudentsCredentials = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => listTeacherStudentCredentials(context.supabase, context.userId));
