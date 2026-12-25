import { collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '../firebase';

// Additive, repeatable migration: keep every legacy document, and never guess
// a family when children in different families share the same name.
export const migrateLegacyAccess = async () => {
  const [kids, logs, medicines] = await Promise.all([
    getDocs(collection(db, 'kids')),
    getDocs(collection(db, 'logs')),
    getDocs(collection(db, 'medicines'))
  ]);
  const familiesByName = new Map<string, Set<string>>();
  kids.forEach(kid => {
    const { name, familyId } = kid.data();
    if (!name || !familyId) return;
    if (!familiesByName.has(name)) familiesByName.set(name, new Set());
    familiesByName.get(name)!.add(familyId);
  });

  const updates: { path: 'logs' | 'medicines'; id: string; fields: Record<string, string> }[] = [];
  let unresolvedLogs = 0;
  logs.forEach(log => {
    if (log.data().familyId) return;
    const families = familiesByName.get(log.data().kidName);
    if (families?.size === 1) updates.push({
      path: 'logs', id: log.id, fields: { familyId: [...families][0] }
    });
    else unresolvedLogs++;
  });
  medicines.forEach(medicine => {
    if (!medicine.data().visibility) updates.push({
      path: 'medicines', id: medicine.id, fields: { visibility: 'public' }
    });
  });
  // Firestore limits a batch to 500 writes; stay below that for future fields.
  for (let i = 0; i < updates.length; i += 400) {
    const batch = writeBatch(db);
    updates.slice(i, i + 400).forEach(({ path, id, fields }) =>
      batch.set(doc(db, path, id), fields, { merge: true }));
    await batch.commit();
  }
  return { migrated: updates.length, unresolvedLogs };
};
