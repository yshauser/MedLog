import { BabysitterAssignment } from '../types';

export const isAssignmentActive = (assignment: BabysitterAssignment, now = new Date()) =>
  assignment.status === 'active' && (!assignment.expiresAt || new Date(assignment.expiresAt) >= now);
