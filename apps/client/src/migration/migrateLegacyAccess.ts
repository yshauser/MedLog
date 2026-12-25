import { collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { planAccessMigration } from './accessPlan';

// Additive and repeatable, see accessPlan.ts. Must run once after deploying the family-scoped rules.
export const migrateLegacyAccess = async () => {
  const read = async (name: string) =>
    (await getDocs(collection(db, name))).docs.map(d => ({ id: d.id, data: d.data() }));
  const [users, access, kids, logs, tasks, medicines, assignments] = await Promise.all(
    ['users', 'user_access', 'kids', 'logs', 'tasks', 'medicines', 'babysitter_assignments'].map(read));
  const { writes, ...report } = planAccessMigration({ users, access, kids, logs, tasks, medicines, assignments });
  // Firestore limits a batch to 500 writes; stay below that.
  for (let i = 0; i < writes.length; i += 400) {
    const batch = writeBatch(db);
    writes.slice(i, i + 400).forEach(({ path, id, fields }) => batch.set(doc(db, path, id), fields, { merge: true }));
    await batch.commit();
  }
  return { migrated: writes.length, ...report };
};
