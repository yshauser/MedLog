import { ADMIN_FAMILY_ID } from '../constants';
import { toAssignmentDoc } from '../services/assignmentAccess';
import { BabysitterAssignment } from '../types';

interface Row {
  id: string;
  data: Record<string, any>;
}

export interface LegacyData {
  users: Row[];
  access: Row[];
  kids: Row[];
  logs: Row[];
  tasks: Row[];
  medicines: Row[];
  assignments: Row[];
}

export interface MigrationWrite {
  path: 'user_access' | 'logs' | 'tasks' | 'medicines' | 'babysitter_assignments';
  id: string;
  fields: Record<string, unknown>;
}

const roleRank: Record<string, number> = { admin: 0, owner: 1, user: 2 };

// Additive and repeatable: never deletes, and never guesses when a name is ambiguous.
export const planAccessMigration = (legacy: LegacyData) => {
  const writes: MigrationWrite[] = [];

  const emails = new Map<string, string>(legacy.access.map(a => [a.id, a.data.username]));
  const conflicts = new Set<string>();
  [...legacy.users]
    .sort((a, b) => (roleRank[a.data.role] ?? 3) - (roleRank[b.data.role] ?? 3))
    .forEach(({ data }) => {
      const email = data.email?.trim().toLowerCase();
      if (!email || !data.familyId) return;
      if (!emails.has(email)) {
        emails.set(email, data.username);
        writes.push({ path: 'user_access', id: email,
          fields: { username: data.username, familyId: data.familyId, role: data.role } });
      } else if (emails.get(email) !== data.username) conflicts.add(email);
    });

  const kidsNamed = (name: string) => legacy.kids.filter(k => k.data.name === name && k.data.familyId);
  const link = (record: Record<string, any>, name: string) => {
    const matches = kidsNamed(name);
    const families = new Set(matches.map(k => k.data.familyId as string));
    const fields: Record<string, string> = {};
    let familyId: string | undefined = record.familyId;
    // Records an admin created for another family were stamped with the admin family.
    if ((!familyId || familyId === ADMIN_FAMILY_ID) && families.size === 1 && !families.has(familyId ?? '')) {
      familyId = fields.familyId = [...families][0];
    }
    const inFamily = matches.filter(k => k.data.familyId === familyId);
    if (!record.kidId && inFamily.length === 1) fields.kidId = inFamily[0].id;
    return { familyId, fields };
  };

  let unresolvedLogs = 0;
  let unresolvedTasks = 0;
  (['logs', 'tasks'] as const).forEach(path => legacy[path].forEach(({ id, data }) => {
    const { familyId, fields } = link(data, path === 'logs' ? data.kidName : data.taskUser);
    if (!familyId) {
      if (path === 'logs') unresolvedLogs++;
      else unresolvedTasks++;
    }
    if (Object.keys(fields).length) writes.push({ path, id, fields });
  }));

  legacy.medicines.forEach(({ id, data }) => {
    if (!data.visibility) writes.push({ path: 'medicines', id, fields: { visibility: 'public' } });
  });

  const latest = new Map<string, BabysitterAssignment>();
  [...legacy.assignments]
    .sort((a, b) => String(a.data.assignedAt).localeCompare(String(b.data.assignedAt)))
    .forEach(({ data }) => {
      const kid = legacy.kids.find(k => k.id === data.kidId);
      if (!data.babysitterEmail || kid?.data.familyId !== data.familyId) return;
      const assignment = toAssignmentDoc(data as BabysitterAssignment);
      latest.set(assignment.id, assignment);
    });
  latest.forEach((assignment, id) => {
    if (legacy.assignments.some(a => a.id === id)) return;
    const fields = Object.fromEntries(Object.entries(assignment).filter(([, v]) => v !== undefined));
    writes.push({ path: 'babysitter_assignments', id, fields });
  });

  return { writes, unresolvedLogs, unresolvedTasks, conflictingEmails: [...conflicts] };
};
