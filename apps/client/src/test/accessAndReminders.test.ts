import { describe, expect, it } from 'vitest';
import { canUseMedicine } from '../services/medicineAccess';
import { isAssignmentActive } from '../services/assignmentAccess';
import { reminderTime, shouldRemind } from '../services/taskReminders';
import { intervalLabel } from '../services/intervalLabel';
import { Medicine, MedicineType, TaskEntry, BabysitterAssignment } from '../types';

const medicine = {
  id: 'm1', name: 'Test', hebName: 'בדיקה', type: MedicineType.Caplets,
  targetAudience: 'כולם', activeIngredient: 'test', strength: '1',
  entries: []
} as Medicine;

describe('legacy-safe family medicine access', () => {
  it('retains access to public legacy medicines until a family selects its list', () => {
    expect(canUseMedicine(medicine, 'f1')).toBe(true);
    expect(canUseMedicine(medicine, 'f1', [])).toBe(false);
    expect(canUseMedicine(medicine, 'f1', ['m1'])).toBe(true);
  });

  it('restricts private medicines even for families without a list', () => {
    const restricted: Medicine = { ...medicine, visibility: 'private', familyIds: ['f2'] };
    expect(canUseMedicine(restricted, 'f1')).toBe(false);
    expect(canUseMedicine(restricted, 'f2', [])).toBe(true);
    expect(canUseMedicine(restricted, 'f1', [], true)).toBe(true);
  });
});

describe('babysitter expiry', () => {
  const assignment = { status: 'active', expiresAt: '2026-12-25T23:59:59.000Z' } as BabysitterAssignment;
  it('stops access at expiration or revocation', () => {
    expect(isAssignmentActive(assignment, new Date('2026-12-25T20:00:00Z'))).toBe(true);
    expect(isAssignmentActive(assignment, new Date('2026-12-26T00:00:00Z'))).toBe(false);
    expect(isAssignmentActive({ ...assignment, status: 'revoked' }, new Date('2026-12-25T20:00:00Z'))).toBe(false);
  });
});

describe('scheduled reminders', () => {
  const task = {
    taskStartDate: '25/12/2026', taskDays: 3, timeInDay: '08:30'
  } as TaskEntry;
  it('recognizes clock and named time slots', () => {
    expect(reminderTime('08:30')).toBe('08:30');
    expect(reminderTime('בוקר')).toBe('08:00');
    expect(reminderTime('unknown')).toBeNull();
  });
  it('only reminds within the task range and before a recorded take', () => {
    expect(shouldRemind(task, new Date(2026, 11, 25, 8, 30))).toBe(true);
    expect(shouldRemind(task, new Date(2026, 11, 24, 8, 30))).toBe(false);
    expect(shouldRemind(task, new Date(2026, 11, 25, 8, 31))).toBe(false);
    expect(shouldRemind({ ...task, takesHistory: [{ date: '2026-12-25', takes: [true] }] },
      new Date(2026, 11, 25, 8, 30))).toBe(false);
  });
});

it('renders a 24-hour interval as once daily', () => {
  expect(intervalLabel(24, 24)).toBe('פעם ביום');
  expect(intervalLabel(6, 8)).toBe('6–8 שעות');
});
