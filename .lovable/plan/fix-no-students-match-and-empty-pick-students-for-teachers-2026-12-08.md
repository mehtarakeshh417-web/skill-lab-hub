# Fix "No students match" and empty "Pick students" for teachers

## Root cause (confirmed)
- The live records show **0 students** for Delhi World School, so none are linked to Priya or Madhu.
- The "My Students" section on the teacher dashboard (Add student / bulk CSV) saves students **only inside that browser**, not to the live records. That is where Priya's 7 students are. They show on her dashboard, but:
  - "Whole class" finds no saved students in Class 5 A, so it says "No students match the selected audience".
  - "Pick students" has no saved students to list.
  - Those students cannot sign in on any device, so they could never receive work.
- Students added by the school (manual or bulk) are already saved properly — that is why ABC Public School's 35 students work.

## Steps
1. Teacher "Add student" and bulk CSV: save to the live records (same path the school uses), with auto-generated username and password, the teacher's school, class and section, and auto-link to the teacher. Show an error if saving fails.
2. Teacher "My Students" list, student details and credentials download: read from the live records instead of the browser copy.
3. Move existing browser-only students: when a teacher opens the dashboard on the browser that still holds them, offer a one-click "Save these students to the portal" that creates them in the live records (new login details are generated and shown). Data in a browser cannot be reached from here, so this has to run once in the browser Priya and Madhu used.
4. "Pick students" in New assignment and New project: every student in the teacher's classes with a checkbox, name, class, section and roll; Select all / Clear, search, class filter and a selected count. Assign disabled until one is ticked.
5. "Whole class": works once students are saved; if a class still has none, show "Class 5 A has no students yet" instead of the generic error.
6. Check end to end: as a teacher add 2 students to Class 5 A, assign an assignment to the whole class and a project to one picked student, then sign in as each student and confirm they see exactly what was assigned.

## Technical details
- Browser-only writes: `registerMockAccount` in `StudentRoster` (`src/routes/teacher.index.tsx` ~line 731) and `src/lib/mock-auth.ts`.
- Reuse `createStudent` / bulk server functions from `src/lib/students.functions.ts`, allowing teacher callers scoped to their own school and sections; link via `student_teacher_assignments`.
- Roster for pickers: `teacherRoster` in `src/lib/learning.server.ts`; targets saved to `objective_targets` / `assignment_targets`.
- Error source: `src/lib/projects.functions.ts:53`, `src/lib/objective-assignments.functions.ts:29`.
