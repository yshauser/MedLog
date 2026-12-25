# Implementation status (2026-12-25)

## Implemented locally

- Node 26.15.1 runtime contract and CI build/test/typecheck.
- Registration review, Google login, additional medicine types and user editor existed before this pass. The current pass keeps the super-admin identity (`yshauser@gmail.com`) non-deletable and limits test login to online development sessions.
- Family medicine list is additive: existing families without `medicineIds` retain their original public catalog; newly created families start with an empty public list. Owners can opt into a curated public list; admins can mark new medicines public/private and choose private families. Owners create private medicines for their own family. No existing documents are deleted.
- Babysitter assignments, presets, expiry, owner configuration, scoped action UI and audit records are additive Firestore collections. Family owners see their assignments; babysitters see their active assignments and may record only granted medicines/tasks in the client.
- Offline pending log/kid writes are saved per user on the device and retried after reconnect. Firebase's IndexedDB cache supplies previously accessed data. Local reminders run only while the scheduled-task page is open and notifications are permitted.
- Dose ranges accept legacy `dos` records and zero-year age for oral drops. A 24-hour interval is shown as "once daily". The home screen, navigation and login use a responsive emerald visual system.
- Additive legacy migration is available to the super admin on User Management. It labels existing medicines public and adds `familyId` to logs whose kid name uniquely identifies a family; ambiguous log entries are retained for manual resolution. No production database migration was executed by this code change.

## Important deployment blockers / limits

- **Do not deploy as a privacy boundary yet.** Existing Firestore rules allow any authenticated user to read all kids, logs, tasks, assignments, presets and activity, and anyone to read users, families and medicines. UI filtering is not access control; private medicines are not server-side private. Before production rollout, bind Firebase Auth UID to a verified user/family record, scope collection queries and Firestore rules by family/assignment, and migrate ambiguous legacy logs. Test users without Firebase Auth cannot work with protected collections.
- Firestore security rules have not been exercised against the emulator. Existing production registration approval and deployment flows have not been end-to-end tested. Do not automatically deploy rules or run the migration against live data without reviewing the resulting access model.
- Local reminders cannot fire when the browser/PWA is closed; reliable background notifications require server-side scheduling and push subscriptions.
- When a public medicine is edited to private, or a family's membership changes, existing Firestore documents/permissions require a reviewed migration strategy. No data is deleted or moved implicitly.
- Ointment dosage fields are still based on the old generic age/dose schema. A medically reviewed specification for application amount, surface, and frequency is needed before changing clinical recommendations or migrating existing ointment rules.
- Offline data availability depends on a previously authenticated Google session, browser storage and documents already cached on that device. Private browsing or a cleared cache cannot supply historical records.
- `npm audit --omit=dev` reports 11 production dependency advisories (1 critical, 9 high, 1 moderate) in the current dependency tree; upgrading or replacing the affected dependencies requires a separate compatibility review.

## Verification

From `apps/client`: `npm ci`, `npx tsc --noEmit`, `npm test`, `npm run build`.
