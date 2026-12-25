import { afterEach, describe, expect, it, vi } from 'vitest';
import { calculateAge, formatAge } from '../services/kidManager';
import { MedicineManager, normalizeAudience } from '../services/medicineManager';
import { filterTakesHistory, validateTask } from '../services/TaskManager';
import { settleWrite } from '../services/settleWrite';
import { planAccessMigration } from '../migration/accessPlan';
import { MedicineType } from '../types';

const birthDateMonthsAgo = (months: number) => {
  const today = new Date();
  const date = new Date(today.getFullYear(), today.getMonth() - months, 1);
  return `01/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
};

describe('F01: age under two is expressed in years', () => {
  it.each([0, 10, 14, 23])('returns %i months as a fraction of a year', months => {
    expect(calculateAge(birthDateMonthsAgo(months))).toBeCloseTo(months / 12);
  });

  it('never matches an older child dose for an infant', () => {
    (MedicineManager as any).medicineGroups = [{
      name: 'קפליות',
      data: [{ type: MedicineType.Caplets, entries: [{ age_low: 6, dos_low: 1, dos_high: 1 }] }]
    }];
    expect(MedicineManager.calculateDosage('קפליות', undefined, calculateAge(birthDateMonthsAgo(10))))
      .toBe('תרופה לא תואמת גיל/משקל');
  });

  it('displays months under two and years from two', () => {
    expect(formatAge(10 / 12)).toBe('10 חודשים');
    expect(formatAge(1 / 12)).toBe('חודש');
    expect(formatAge(5.5)).toBe('5.5');
  });
});

it('F09: maps English audience values to the stored Hebrew values', () => {
  expect(normalizeAudience('kids')).toBe('ילדים');
  expect(normalizeAudience('מבוגרים')).toBe('מבוגרים');
});

it('F13: keeps the takes of the first and last treatment days', () => {
  const history = ['2026-12-19', '2026-12-20', '2026-12-22', '2026-12-23']
    .map(date => ({ date, takes: [true] }));
  expect(filterTakesHistory(history, new Date(2026, 11, 20), new Date(2026, 11, 22)).map(r => r.date))
    .toEqual(['2026-12-20', '2026-12-22']);
});

it('F14: requires child, medicine, start date and positive counts', () => {
  const task = { taskUser: 'נועה', medicine: 'אקמול', taskStartDate: '25/12/2026', taskDays: 3, timesPerDay: 2 };
  expect(validateTask(task)).toBeNull();
  expect(validateTask({ ...task, taskUser: '' })).not.toBeNull();
  expect(validateTask({ ...task, medicine: ' ' })).not.toBeNull();
  expect(validateTask({ ...task, taskStartDate: '' })).not.toBeNull();
  expect(validateTask({ ...task, taskDays: 0 })).not.toBeNull();
  expect(validateTask({ ...task, timesPerDay: 0 })).not.toBeNull();
});

describe('F08: writes do not block the UI while offline', () => {
  afterEach(() => vi.restoreAllMocks());
  const never = () => new Promise<void>(() => {});

  it('resolves immediately when offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await expect(settleWrite(never())).resolves.toBeUndefined();
  });

  it('gives up waiting when the server does not answer', async () => {
    await expect(settleWrite(never(), 5)).resolves.toBeUndefined();
  });

  it('still reports a rejected write when online', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(settleWrite(Promise.reject(new Error('denied')))).rejects.toThrow('denied');
  });
});

describe('F03: access migration plan', () => {
  const row = (id: string, data: Record<string, unknown>) => ({ id, data });
  const legacy = {
    users: [
      row('dana', { username: 'dana', role: 'owner', familyId: 'f1', email: 'Dana@Example.com' }),
      row('copy', { username: 'copy', role: 'user', familyId: 'f2', email: 'dana@example.com' }),
      row('noMail', { username: 'noMail', role: 'user', familyId: 'f1' })
    ],
    access: [],
    kids: [
      row('k1', { name: 'נועה', familyId: 'f1' }),
      row('k2', { name: 'איתי', familyId: 'f1' }),
      row('k3', { name: 'איתי', familyId: 'f2' })
    ],
    logs: [
      row('l1', { kidName: 'נועה' }),
      row('l2', { kidName: 'איתי' }),
      row('l3', { kidName: 'נועה', familyId: 'admin-family' }),
      row('l4', { kidName: 'איתי', familyId: 'f2' })
    ],
    tasks: [row('t1', { taskUser: 'נועה', familyId: 'f1' })],
    medicines: [row('m1', {}), row('m2', { visibility: 'private' })],
    assignments: [
      row('a-old', { kidId: 'k1', familyId: 'f1', babysitterEmail: 'Sitter@x.com', status: 'revoked',
        assignedAt: '2026-01-01T00:00:00.000Z' }),
      row('a-new', { kidId: 'k1', familyId: 'f1', babysitterEmail: 'sitter@x.com', status: 'active',
        assignedAt: '2026-02-01T00:00:00.000Z', expiresAt: '2027-01-01T00:00:00.000Z' }),
      row('a-orphan', { kidId: 'gone', familyId: 'f1', babysitterEmail: 'sitter@x.com', status: 'active' })
    ]
  };
  const plan = planAccessMigration(legacy);
  const written = (path: string, id: string) => plan.writes.find(w => w.path === path && w.id === id)?.fields;

  it('indexes users by lower-case email and reports duplicates', () => {
    expect(written('user_access', 'dana@example.com')).toEqual({ username: 'dana', role: 'owner', familyId: 'f1' });
    expect(plan.writes.filter(w => w.path === 'user_access')).toHaveLength(1);
    expect(plan.conflictingEmails).toEqual(['dana@example.com']);
  });

  it('links logs and tasks to families and kids without guessing', () => {
    expect(written('logs', 'l1')).toEqual({ familyId: 'f1', kidId: 'k1' });
    expect(written('logs', 'l2')).toBeUndefined();
    expect(written('logs', 'l3')).toEqual({ familyId: 'f1', kidId: 'k1' });
    expect(written('logs', 'l4')).toEqual({ kidId: 'k3' });
    expect(written('tasks', 't1')).toEqual({ kidId: 'k1' });
    expect(plan.unresolvedLogs).toBe(1);
  });

  it('copies the latest assignment to its fixed id and marks legacy medicines public', () => {
    expect(written('babysitter_assignments', 'k1_sitter@x.com')).toMatchObject({
      id: 'k1_sitter@x.com', babysitterEmail: 'sitter@x.com', status: 'active',
      expiresAtMs: Date.parse('2027-01-01T00:00:00.000Z')
    });
    expect(plan.writes.filter(w => w.path === 'babysitter_assignments')).toHaveLength(1);
    expect(plan.writes.filter(w => w.path === 'medicines').map(w => w.id)).toEqual(['m1']);
  });

  it('has nothing left to do on a second run', () => {
    const apply = (path: string, rows: { id: string; data: Record<string, unknown> }[]) => {
      const byId = new Map(rows.map(r => [r.id, r.data]));
      plan.writes.filter(w => w.path === path).forEach(w => byId.set(w.id, { ...byId.get(w.id), ...w.fields }));
      return [...byId].map(([id, data]) => ({ id, data }));
    };
    expect(planAccessMigration({
      ...legacy,
      access: apply('user_access', legacy.access),
      logs: apply('logs', legacy.logs),
      tasks: apply('tasks', legacy.tasks),
      medicines: apply('medicines', legacy.medicines),
      assignments: apply('babysitter_assignments', legacy.assignments)
    }).writes).toEqual([]);
  });
});
