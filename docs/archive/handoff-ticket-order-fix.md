# Handoff: ticket ordering & kanban UX fixes — 2026-12-16

## Merged PRs (all auto-deployed to prod)
- #75 list/table views append new tasks at the bottom (kanban-only before)
- #77 skeleton cards while a bucket loads its next page
- #78 overlay scrollbar for buckets (native bar reserved card width)
- #79 scrollbar feel: 2s idle hide, hugs bucket edge, dimmed
- #80 restored tasks placed on TOP of views (bottom placement hid them past the loaded window); created tasks still append at bottom. Frontend restore patch uses `insertTaskIntoBoards(client, restored, {placeAtTop: true})`.

## Data repairs on prod DB (`~/projects/focus-project/vikunja.db`, SSH via `ssh -i ~/.ssh/focusproject-deploy-ci -p 2222 deploy@100.94.18.108`)
- Renormalized `task_positions` by `tasks.index` asc (spacing 65536) for views 2,3,4 (project 1) and 9,10,11,12 (project 3) — done twice because the user kept using the app in between; final state: 171 tasks in project 3, all views inverted=0%.
- Indexes 2–16 of project 3 were permanently purged by the user (not a bug).
- ⚠️ When inspecting the prod SQLite from CLI, a `mode=ro` connection returned a STALE snapshot (WAL not visible). Use a normal writable connection.

## Dev machine
- Backend rebuilt (`mage build:build` → `./vikunja`) and restarted on :3456 at 14:51 local; log /tmp/vikunja-dev.log.
- Dev DB `~/.local/share/vikunja/vikunja.db` renormalized earlier for views 4, 177, 179.

## User's ordering preference
- Ticket lists/boards read OLDEST first (ticket code ascending, top-down).
- Restored tickets must be visible immediately (top placement).
