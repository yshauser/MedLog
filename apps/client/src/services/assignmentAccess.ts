import { BabysitterAssignment } from '../types';

export const isAssignmentActive = (assignment: BabysitterAssignment, now = new Date()) =>
  assignment.status === 'active' && (!assignment.expiresAt || new Date(assignment.expiresAt) >= now);

// firestore.rules looks assignments up by this id.
export const assignmentDocId = (kidId: string, email: string) => `${kidId}_${email.toLowerCase()}`;

export const toAssignmentDoc = (assignment: BabysitterAssignment): BabysitterAssignment => ({
  ...assignment,
  id: assignmentDocId(assignment.kidId, assignment.babysitterEmail),
  babysitterEmail: assignment.babysitterEmail.toLowerCase(),
  expiresAtMs: assignment.expiresAt ? Date.parse(assignment.expiresAt) : undefined
});
