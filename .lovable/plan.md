# Make Priya's students appear in "Pick students" and receive work

## What I found
- The live records show **no students at all** for Delhi World School, and none linked to Priya (priyax). Her 7 classes are saved, which is why "Whole class" works.
- The school screen also shows students that are kept only inside the browser (an older demo store). Priya's 6 students are most likely stored that way, so they appear on the school screen but do not exist for login, for Priya's list, or for assignments.

## Steps
1. Find the add-student path used for Priya's 6 students and confirm it saved them only in the browser.
2. Fix every add-student path (school manual, school bulk upload, teacher add) so students are always saved to the live records, get a generated username and password, and are auto-linked to the teacher of their class and section. Show an error if saving fails instead of silently keeping a local copy.
3. Stop showing browser-only students on the school screen, so counts match what teachers and students really see.
4. Re-add the 6 students: if their names, classes and sections can be read from the school's screen, ask you to re-enter them (or upload a CSV) — browser-only data cannot be read from here.
5. "Pick students" in New assignment and New project: list every student in the teacher's classes with a checkbox, name, class, section and roll; Select all / Clear, search, and a selected count. Assign stays disabled until one is ticked.
6. Check end to end: as Priya pick 2 students, assign one assignment and one project, then sign in as one of them and confirm both appear; an unpicked student must not see them.

## Technical details
- Files: `src/routes/school.index.tsx` (mock merge at lines ~275-320), `src/lib/mock-auth.ts`, `src/routes/teacher.assignments.tsx`, `src/routes/teacher.projects.tsx`, `teacherRoster` in `src/lib/learning.server.ts`.
- Picked students saved to `objective_targets` / `assignment_targets`.
