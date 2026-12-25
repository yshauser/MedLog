import { BabysitterActivity, BabysitterAssignment } from '../types';
import { addDocument, queryBy } from './firestoreService';
import { isAssignmentActive, toAssignmentDoc } from './assignmentAccess';

export { isAssignmentActive } from './assignmentAccess';

export const getFamilyAssignments = (familyId: string) =>
  queryBy<BabysitterAssignment>('babysitter_assignments', 'familyId', familyId);

export const getBabysitterAssignments = async (email: string) =>
  (await queryBy<BabysitterAssignment>('babysitter_assignments', 'babysitterEmail', email.toLowerCase()))
    .filter(a => isAssignmentActive(a));

export const getPreset = async (familyId: string, kidId: string, email: string) =>
  (await queryBy<{ id: string; allowedMedicines: string[]; allowedTaskIds: string[] }>(
    'babysitter_presets', 'familyId', familyId
  )).find(p => p.id === `${kidId}_${encodeURIComponent(email.toLowerCase())}`);

export const logBabysitterActivity = async (
  assignment: BabysitterAssignment,
  type: BabysitterActivity['type'],
  performedBy: string,
  details = ''
) => addDocument<BabysitterActivity>('babysitter_activity_log', {
  id: crypto.randomUUID(),
  assignmentId: assignment.id,
  familyId: assignment.familyId,
  kidId: assignment.kidId,
  kidName: assignment.kidName,
  babysitterEmail: assignment.babysitterEmail,
  performedBy,
  type,
  details,
  timestamp: new Date().toISOString()
});

export const getFamilyActivity = async (familyId: string) =>
  (await queryBy<BabysitterActivity>('babysitter_activity_log', 'familyId', familyId))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

const savePreset = (a: BabysitterAssignment) =>
  addDocument('babysitter_presets', {
    id: `${a.kidId}_${encodeURIComponent(a.babysitterEmail.toLowerCase())}`,
    kidId: a.kidId,
    babysitterEmail: a.babysitterEmail,
    familyId: a.familyId,
    allowedMedicines: a.allowedMedicines,
    allowedTaskIds: a.allowedTaskIds,
    updatedAt: new Date().toISOString()
  });

// Overwrites the whole document, so a removed expiry date does not linger.
const saveAssignment = (a: BabysitterAssignment) => addDocument('babysitter_assignments', toAssignmentDoc(a));

export const assignBabysitter = async (a: BabysitterAssignment) => {
  const assignment = toAssignmentDoc(a);
  await saveAssignment(assignment);
  await savePreset(assignment);
  await logBabysitterActivity(assignment, 'assigned', a.createdByOwner);
};

export const updateAssignment = async (
  a: BabysitterAssignment,
  fields: Pick<BabysitterAssignment, 'allowedMedicines' | 'allowedTaskIds' | 'expiresAt' | 'privateMedicines'>,
  actor: string
) => {
  await saveAssignment({ ...a, ...fields });
  await savePreset({ ...a, ...fields });
  await logBabysitterActivity(a, 'config_updated', actor);
};

export const revokeAssignment = async (a: BabysitterAssignment, actor: string) => {
  await saveAssignment({ ...a, status: 'revoked', revokedAt: new Date().toISOString() });
  await logBabysitterActivity(a, 'unassigned', actor);
};

export const expireStaleAssignments = async (assignments: BabysitterAssignment[]) => {
  for (const a of assignments) {
    if (a.status === 'active' && a.expiresAt && !isAssignmentActive(a)) {
      await saveAssignment({ ...a, status: 'expired', revokedAt: new Date().toISOString() });
      await logBabysitterActivity(a, 'expired', 'system');
    }
  }
};
