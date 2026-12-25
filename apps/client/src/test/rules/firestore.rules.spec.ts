// @vitest-environment node
import { readFileSync } from 'fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

let env: RulesTestEnvironment;

const as = (email: string) => env.authenticatedContext(email, { email, email_verified: true }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const owner = () => as('Owner@a.com');
const member = () => as('member@a.com');
const other = () => as('owner@b.com');
const sitter = () => as('sitter@b.com');
const stranger = () => as('stranger@x.com');
const superAdmin = () => as('yshauser@gmail.com');

const log = { kidName: 'נועה', kidId: 'k1', familyId: 'a', selectedMedicine: '' };
const sitterLog = { ...log, performedByRole: 'babysitter', performedBy: 'sitter' };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-medlog',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') }
  });
});
afterAll(() => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    const seed = (path: string, data: object) => setDoc(doc(db, path), data);
    for (const [username, email, familyId, role] of [
      ['owner', 'owner@a.com', 'a', 'owner'], ['member', 'member@a.com', 'a', 'user'],
      ['other', 'owner@b.com', 'b', 'owner'], ['sitter', 'sitter@b.com', 'b', 'user']
    ]) {
      await seed(`users/${username}`, { username, email, familyId, role });
      await seed(`user_access/${email}`, { username, familyId, role });
    }
    await seed('families/a', { name: 'A', ownerId: 'owner' });
    await seed('kids/k1', { name: 'נועה', familyId: 'a' });
    await seed('kids/k2', { name: 'איתי', familyId: 'a' });
    await seed('logs/l1', log);
    await seed('tasks/t1', { familyId: 'a', kidId: 'k1', taskUser: 'נועה' });
    await seed('tasks/t2', { familyId: 'a', kidId: 'k1', taskUser: 'נועה' });
    await seed('medicines/pub', { visibility: 'public' });
    await seed('medicines/priv', { visibility: 'private', familyIds: ['a'] });
    await seed('babysitter_assignments/k1_sitter@b.com', {
      kidId: 'k1', kidName: 'נועה', familyId: 'a', babysitterEmail: 'sitter@b.com', status: 'active',
      allowedMedicines: ['pub'], allowedTaskIds: ['t1'], expiresAtMs: Date.now() + 3_600_000
    });
  });
});

describe('family isolation', () => {
  it('lets members read their own family only', async () => {
    await assertSucceeds(getDocs(query(collection(member(), 'kids'), where('familyId', '==', 'a'))));
    await assertSucceeds(getDocs(query(collection(member(), 'logs'), where('familyId', '==', 'a'))));
    await assertSucceeds(getDocs(query(collection(member(), 'users'), where('familyId', '==', 'a'))));
    for (const path of ['kids/k1', 'logs/l1', 'tasks/t1', 'families/a', 'users/owner']) {
      await assertFails(getDoc(doc(other(), path)));
      await assertFails(getDoc(doc(stranger(), path)));
      await assertFails(getDoc(doc(anon(), path)));
    }
    await assertFails(getDocs(collection(member(), 'logs')));
  });

  it('blocks writes into another family', async () => {
    await assertFails(setDoc(doc(other(), 'logs/x'), log));
    await assertFails(updateDoc(doc(other(), 'kids/k1'), { familyId: 'b' }));
    await assertFails(deleteDoc(doc(other(), 'tasks/t1')));
    await assertSucceeds(setDoc(doc(member(), 'logs/x'), log));
  });

  it('lets only owners manage kids', async () => {
    await assertFails(setDoc(doc(member(), 'kids/new'), { familyId: 'a' }));
    await assertSucceeds(setDoc(doc(owner(), 'kids/new'), { familyId: 'a' }));
  });

  it('lets the admin see everything', async () => {
    await assertSucceeds(getDocs(collection(superAdmin(), 'logs')));
    await assertSucceeds(getDocs(collection(superAdmin(), 'medicines')));
  });
});

describe('roles cannot be escalated', () => {
  it('rejects self registration and role changes', async () => {
    await assertFails(setDoc(doc(stranger(), 'user_access/stranger@x.com'), { familyId: 'a', role: 'owner', username: 'x' }));
    await assertFails(setDoc(doc(stranger(), 'users/x'), { familyId: 'a', role: 'owner', username: 'x' }));
    await assertFails(updateDoc(doc(member(), 'users/member'), { role: 'owner' }));
    await assertFails(updateDoc(doc(owner(), 'users/member'), { role: 'admin' }));
    await assertSucceeds(updateDoc(doc(member(), 'users/member'), { kidOrder: ['k2'] }));
  });

  it('lets an owner add a family member, keeping both records consistent', async () => {
    const db = owner();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users/new'), { username: 'new', email: 'new@a.com', familyId: 'a', role: 'user' });
    batch.set(doc(db, 'user_access/new@a.com'), { username: 'new', familyId: 'a', role: 'user' });
    await assertSucceeds(batch.commit());
  });

  it('does not let an owner capture another family account', async () => {
    const db = owner();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users/grab'), { username: 'grab', email: 'owner@b.com', familyId: 'a', role: 'user' });
    batch.set(doc(db, 'user_access/owner@b.com'), { username: 'grab', familyId: 'a', role: 'user' });
    await assertFails(batch.commit());
    await assertFails(updateDoc(doc(owner(), 'users/sitter'), { familyId: 'a' }));
  });

  it('lets owners look up an address but not list them', async () => {
    await assertSucceeds(getDoc(doc(owner(), 'user_access/sitter@b.com')));
    await assertSucceeds(getDoc(doc(owner(), 'user_access/nobody@b.com')));
    await assertFails(getDocs(collection(owner(), 'user_access')));
    await assertFails(getDoc(doc(member(), 'user_access/sitter@b.com')));
  });
});

describe('medicines', () => {
  it('keeps private medicines private', async () => {
    await assertSucceeds(getDocs(query(collection(anon(), 'medicines'), where('visibility', '==', 'public'))));
    await assertSucceeds(getDocs(query(collection(member(), 'medicines'),
      where('visibility', '==', 'private'), where('familyIds', 'array-contains', 'a'))));
    await assertFails(getDoc(doc(other(), 'medicines/priv')));
    await assertFails(setDoc(doc(other(), 'medicines/pub'), { visibility: 'private', familyIds: ['b'] }));
    await assertSucceeds(setDoc(doc(other(), 'medicines/mine'), { visibility: 'private', familyIds: ['b'] }));
  });
});

describe('babysitter', () => {
  it('reads only the assigned kid and tasks', async () => {
    await assertSucceeds(getDocs(query(collection(sitter(), 'babysitter_assignments'),
      where('babysitterEmail', '==', 'sitter@b.com'))));
    await assertSucceeds(getDoc(doc(sitter(), 'kids/k1')));
    await assertSucceeds(getDoc(doc(sitter(), 'tasks/t1')));
    await assertFails(getDoc(doc(sitter(), 'kids/k2')));
    await assertFails(getDoc(doc(sitter(), 'tasks/t2')));
    await assertFails(getDoc(doc(sitter(), 'logs/l1')));
  });

  it('records only granted actions', async () => {
    await assertSucceeds(setDoc(doc(sitter(), 'logs/s1'), sitterLog));
    await assertSucceeds(setDoc(doc(sitter(), 'logs/s2'), { ...sitterLog, selectedMedicine: 'x', medicineId: 'pub' }));
    await assertFails(setDoc(doc(sitter(), 'logs/s3'), { ...sitterLog, selectedMedicine: 'x', medicineId: 'priv' }));
    await assertFails(setDoc(doc(sitter(), 'logs/s4'), { ...sitterLog, kidId: 'k2' }));
    await assertSucceeds(updateDoc(doc(sitter(), 'tasks/t1'), { takesHistory: [] }));
    await assertFails(updateDoc(doc(sitter(), 'tasks/t1'), { dose: 9 }));
    await assertSucceeds(setDoc(doc(sitter(), 'babysitter_activity_log/e1'),
      { kidId: 'k1', familyId: 'a', babysitterEmail: 'sitter@b.com', performedBy: 'sitter' }));
  });

  it.each([{ status: 'revoked' }, { expiresAtMs: 1 }])('loses access when %o', async change => {
    await assertSucceeds(updateDoc(doc(owner(), 'babysitter_assignments/k1_sitter@b.com'), change));
    await assertFails(getDoc(doc(sitter(), 'kids/k1')));
    await assertFails(setDoc(doc(sitter(), 'logs/s1'), sitterLog));
  });

  it('cannot be granted for a kid of another family', async () => {
    await assertFails(setDoc(doc(other(), 'babysitter_assignments/k1_owner@b.com'),
      { kidId: 'k1', familyId: 'b', babysitterEmail: 'owner@b.com', status: 'active' }));
  });
});
