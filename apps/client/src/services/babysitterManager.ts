import { BabysitterActivity, BabysitterAssignment } from '../types';
import { addDocument, getCollection, updateDocument } from './firestoreService';
import { isAssignmentActive } from './assignmentAccess';

export { isAssignmentActive } from './assignmentAccess';

export const getFamilyAssignments = async (familyId: string) =>
  (await getCollection<BabysitterAssignment>('babysitter_assignments'))
    .filter(a => a.familyId === familyId);

export const getBabysitterAssignments = async (email: string) =>
  (await getCollection<BabysitterAssignment>('babysitter_assignments'))
    .filter(a => a.babysitterEmail.toLowerCase() === email.toLowerCase() && isAssignmentActive(a));

export const getPreset = async (kidId: string, email: string) => {
  const presets = await getCollection<{
    id: string; allowedMedicines: string[]; allowedTaskIds: string[];
  }>('babysitter_presets');
  return presets.find(p => p.id === `${kidId}_${encodeURIComponent(email.toLowerCase())}`);
};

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
  (await getCollection<BabysitterActivity>('babysitter_activity_log'))
    .filter(a => a.familyId === familyId)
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

export const assignBabysitter = async (a: BabysitterAssignment) => {
  await addDocument('babysitter_assignments', a);
  await savePreset(a);
  await logBabysitterActivity(a, 'assigned', a.createdByOwner);
};

export const updateAssignment = async (
  a: BabysitterAssignment, fields: Pick<BabysitterAssignment, 'allowedMedicines' | 'allowedTaskIds' | 'expiresAt'>,
  actor: string
) => {
  await updateDocument('babysitter_assignments', a.id, fields);
  await savePreset({ ...a, ...fields });
  await logBabysitterActivity(a, 'config_updated', actor);
};

export const revokeAssignment = async (a: BabysitterAssignment, actor: string) => {
  await updateDocument('babysitter_assignments', a.id,
    { status: 'revoked', revokedAt: new Date().toISOString() });
  await logBabysitterActivity(a, 'unassigned', actor);
};

export const expireStaleAssignments = async (assignments: BabysitterAssignment[]) => {
  for (const a of assignments) {
    if (a.status === 'active' && a.expiresAt && !isAssignmentActive(a)) {
      await updateDocument('babysitter_assignments', a.id,
        { status: 'expired', revokedAt: new Date().toISOString() });
      await logBabysitterActivity(a, 'expired', 'system');
    }
  }
};
