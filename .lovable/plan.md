# Pick Students: show the teacher's students with checkboxes

## What I found
- Priya (priyax) and Madhu (madhu123) at Delhi World School: the school has **0 students saved**, so "Pick students" has nothing to list. Classes show because they are assigned to the teacher directly.
- Meena (meena123) at ABC Public School has 19 linked students, so her list should fill — this is the account I will use to confirm the screen works.

## Steps
1. Sign in as Meena in the preview, open New assignment and New project, switch to "Pick students" and confirm her 19 students appear. If they do not, fix the list so it shows every student in the teacher's classes.
2. Make the "Pick students" list consistent in both screens:
   - One row per student with a checkbox, name, class, section and roll number.
   - "Select all" / "Clear" buttons, a search box and a class filter.
   - A count of selected students; the Assign button stays disabled until at least one is ticked.
3. Clear empty message when the teacher has classes but no students yet: "No students in your classes yet. Ask your school to add students to Class X / Section Y."
4. Confirm delivery: assign one assignment and one project to two picked students as Meena, then sign in as one of those students and check both appear on their dashboard; a student who was not picked must not see them.

## Technical details
- Files: `src/routes/teacher.assignments.tsx`, `src/routes/teacher.projects.tsx` (shared picker component), roster from `teacherRoster` in `src/lib/learning.server.ts`.
- Picked students are saved to `objective_targets` / `assignment_targets`; student lists already read these.
- Delhi World School still needs students added by the school before Priya can pick anyone.
