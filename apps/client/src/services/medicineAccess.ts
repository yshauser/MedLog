import { Medicine } from '../types';

// Legacy families have no medicineIds field: keep their existing public catalog
// available until the owner explicitly curates it. No existing documents are removed.
export const canUseMedicine = (
  medicine: Medicine,
  familyId: string,
  medicineIds?: string[],
  isAdmin = false
): boolean => {
  if (isAdmin) return true;
  if (medicine.visibility === 'private') return (medicine.familyIds ?? []).includes(familyId);
  return medicineIds === undefined || medicineIds.includes(medicine.id);
};
