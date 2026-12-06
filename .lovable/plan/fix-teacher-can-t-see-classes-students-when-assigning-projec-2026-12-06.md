# Fix: teacher can't see classes/students when assigning projects and assignments

## What I found
- Teacher **Priya Arora (priyax)** at **Delhi World School** has 7 classes linked (Class 5 A/Lotus/Lily, Class 6 B, Class 7 A, Class 8 Red/Blue).
- But Delhi World School has **0 student records saved**, and 0 students are linked to Priya. So the students you added never got saved for this school.
- The Assignment and Project screens build their class list **from saved students**, so with no students, no class shows either.
- Those screens also list **every student in the school**, not just the teacher's own classes and students.

## Changes
1. **Find why the students weren't saved.** Re-test adding students (one by one and bulk upload) for Delhi World School, check the error, and fix it so students are stored and auto-linked to the teacher who owns their Class/Section.
2. **Show only the teacher's own classes and students** in both the Assignment and Project screens:
   - Class/Section choices come from the classes assigned to that teacher, so they appear even before students are added.
   - Student choices show only students linked to that teacher (directly or through their classes).
3. **Check on save**: the server refuses an assignment/project aimed at a class or student not assigned to that teacher.
4. Verify with Priya's login: classes appear, students appear after adding, and assigning works for both screens.

## Technical details
- `studentDirectory()` in `src/lib/projects.server.ts` and `src/lib/objective-assignments.server.ts` → replace with a shared `teacherRoster(teacherId)` returning `{ sections: class_sections where teacher_id, students: union of student_teacher_assignments + students matching those sections }`.
- Studio dropdowns use `sections` for class/section targets.
- Create endpoints validate `target_class/target_section` and student ids against that roster.
- Student creation path (school manual + bulk) to be debugged via server logs; no schema change expected.
