import {SuspensionMedicine, CapletMedicine, GranulesMedicine, Medicine, CapsulesMedicine, SuppositoriesMedicine, OralDropsMedicine, InhalersMedicine, OintmentsMedicine} from '../types';
import { getMedicines, getCollection, Viewer } from './firestoreService';

interface DefaultUnits {
  suspension: string;
  caplets: string;
  granules: string;
  weight: string;
  age: string;
}

interface Metadata {
  defaultUnits: DefaultUnits;
}

interface Alias {
  name: string;
  hebName: string;
  company: string;
}

// Active ingredient related interfaces
interface DailyDose {
  adult: string;
  pediatric: string;
}

interface ActiveIngredient {
  alternativeNames: string[];
  category: string;
  maxDailyDose: DailyDose;
}

interface TargetAudience {
  audience: string;
}

// Main data structure interfaces
interface MedicinesData {
  suspension: SuspensionMedicine[];
  caplets: CapletMedicine[];
  granules: GranulesMedicine[];
  capsules: CapsulesMedicine[];
  suppositories: SuppositoriesMedicine[];
  oralDrops: OralDropsMedicine[];
  inhalers: InhalersMedicine[];
  ointments: OintmentsMedicine[];
}

interface MedicineDataFile {
  version: string;
  lastUpdated: string;
  metadata: Metadata;
  medicines: MedicinesData;
  activeIngredients: Record<string, ActiveIngredient>;
  targetAudience: Record<string, TargetAudience>;
}

// Medicine group for UI organization
export interface MedicineGroup {
  name: string;
  data: Medicine[];
}

const audienceNames: Record<string, string> = { kids: 'ילדים', adults: 'מבוגרים', all: 'כולם' };
export const normalizeAudience = (audience: string): string => audienceNames[audience] ?? audience;

export class MedicineManager {
  private static medicineGroups: MedicineGroup[] = [];
  private static activeIngredients: Record<string, ActiveIngredient> = {};
  private static targetAudience: Record<string, TargetAudience> = {};
  private static metadata: Metadata | null = null;

  private static viewer: Viewer | null = null;
  private static loadCount = 0;

  // Passing a viewer (or null) changes whose private medicines are loaded.
  static async initialize(viewer?: Viewer | null): Promise<void> {
    if (viewer !== undefined) this.viewer = viewer;
    const load = ++this.loadCount;
    try {
      // Get medicines from Firestore
      const medicines = (await getMedicines(this.viewer)).map(medicine =>
        ({ ...medicine, targetAudience: normalizeAudience(medicine.targetAudience) }));
      
      // Get metadata document from Firestore
      const metadataCollection = await getCollection<any>('metadata');
      const metadataDoc = metadataCollection.find(doc => doc.id === 'medicineMetadata');
      
      if (metadataDoc) {
        this.metadata = metadataDoc.defaultUnits ? { defaultUnits: metadataDoc.defaultUnits } : null;
        this.activeIngredients = metadataDoc.activeIngredients || {};
        this.targetAudience = metadataDoc.targetAudience || {};
      }
      
      console.log('MedicineManager from Firestore', { medicines, metadata: this.metadata });

      if (load !== this.loadCount) return;

      // Group medicines by type
      const suspensionMeds = medicines.filter(med => med.type === 'suspension');
      const capletMeds = medicines.filter(med => med.type === 'caplets');
      const capsuleMeds = medicines.filter(med => med.type === 'capsules');
      const granuleMeds = medicines.filter(med => med.type === 'granules');
      const suppositoriesMeds = medicines.filter(med => med.type === 'suppositories');
      const oralDropsMeds = medicines.filter(med => med.type === 'oralDrops');
      const inhalersMeds = medicines.filter(med => med.type === 'inhalers');
      const ointmentsMeds = medicines.filter(med => med.type === 'ointments');
      
      // Initialize medicine groups
      this.medicineGroups = [
        ...suspensionMeds.map(med => ({
          name: med.hebName,
          data: [med]
        })),
        ...capletMeds.map(med => ({
          name: med.hebName,
          data: [med]
        })),
        ...capsuleMeds.map(med => ({
          name: med.hebName,
          data: [med]
        })),
        ...granuleMeds.map(med => ({
          name: med.hebName,
          data: [med]
        })),
        ...suppositoriesMeds.map(med => ({
          name: med.hebName,
          data: [med]
        })),
        ...oralDropsMeds.map(med => ({
          name: med.hebName,
          data: [med]
        })),
        ...inhalersMeds.map(med => ({
          name: med.hebName,
          data: [med]
        })),
        ...ointmentsMeds.map(med => ({
          name: med.hebName,
          data: [med]
        }))
      ];
    } catch (error) {
      console.error('Failed to load medicines data:', error);
      throw error;
    }
  }

  // Private medicines a family shared with its babysitter.
  static include(medicines: Medicine[]): void {
    medicines.forEach(medicine => {
      if (!this.medicineGroups.some(group => group.data[0].id === medicine.id)) {
        this.medicineGroups.push({ name: medicine.hebName, data: [medicine] });
      }
    });
  }

  static getMedicineGroups(): MedicineGroup[] {
    return this.medicineGroups;
  }

  static getActiveIngredients(): Record<string, ActiveIngredient> {
    return this.activeIngredients;
  }

  static getTargetAudience(): Record<string, TargetAudience> {
    return this.targetAudience;
  }

  static getMetadata(): Metadata | null {
    return this.metadata;
  }

  static findMedicineByName(name: string): Medicine | undefined {
    const trimmedName = name.trim();
    for (const group of this.medicineGroups) {
      if (group.name === trimmedName && group.data.length > 0) {
        return group.data[0];
      }
    }
    return undefined;
  }

  static findMedicinesByActiveIngredient(ingredient: string): Medicine[] {
    return this.medicineGroups
      .flatMap(group => group.data)
      .filter(medicine => medicine.activeIngredient === ingredient);
  }

  static findMedicinesByTargetAudience (audience: string): MedicineGroup[] {
    console.log ('in targetAudience', {audience});
    audience = normalizeAudience(audience);
    const requested = this.medicineGroups.filter(group => group.data.some(medicine => medicine.targetAudience === audience));
    const all = this.medicineGroups.filter(group => group.data.some(medicine => medicine.targetAudience === 'כולם'));
    console.log ('after targetAudience', {requested,all});
    return [...requested, ...all];
  }

  static findMedicinesGroupsByType(type: string): MedicineGroup[] {
    console.log ('in find by type', {type});
    return this.medicineGroups.filter(group => group.data.some(med => med.type === type));
  }

  static calculateDosage(medicineName: string, kidWeight: number | undefined, kidAge: number | undefined): string {
    const medicineGroup = this.medicineGroups.find(group => group.name === medicineName.trim());

    if (medicineGroup) {
      const medicine = medicineGroup.data[0];
      if (!medicine) return '';

      if (medicine.type === 'suspension') {
        const entry = medicine.entries.find(
          e => (kidWeight as number) >= e.w_low && (!e.w_high || (kidWeight as number) <= e.w_high)
        );
        const dose = entry?.dos_low ?? (entry as typeof entry & { dos?: number })?.dos;
        if (dose !== undefined) {
          return entry?.dos_high && entry.dos_high !== dose
            ? `${dose}-${entry.dos_high} מ"ל`
            : `${dose} מ"ל`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      } else if (medicine.type === 'caplets') {
        const entry = medicine.entries.find(
          e => (kidAge as number) >= e.age_low && (!e.age_high || (kidAge as number) <= e.age_high)
        );
        if (entry?.dos_low) {
          if (!entry.dos_high || entry.dos_high === entry.dos_low) {
            return `${entry.dos_low} קפליות`;
          }
          return `${entry.dos_low}-${entry.dos_high} קפליות`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      } else if (medicine.type === 'capsules') {
        const entry = medicine.entries.find(
          e => (kidAge as number) >= e.age_low && (!e.age_high || (kidAge as number) <= e.age_high)
        );
        if (entry?.dos_low) {
          if (!entry.dos_high || entry.dos_high === entry.dos_low) {
            return `${entry.dos_low} קפסולות`;
          }
          return `${entry.dos_low}-${entry.dos_high} קפסולות`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      } else if (medicine.type === 'granules') {
        const entry = medicine.entries.find(
          e => (kidAge as number) >= e.age_low && (!e.age_high || (kidAge as number) <= e.age_high)
        );
        if (entry?.dos_low) {
          if (!entry.dos_high || entry.dos_high === entry.dos_low) {
            return `${entry.dos_low} אריזת גרנולות`;
          }
          return `${entry.dos_low}-${entry.dos_high} אריזות גרנולות`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      } else if (medicine.type === 'suppositories') {
        const entry = (medicine as SuppositoriesMedicine).entries.find(
          e => (kidAge as number) >= e.age_low && (!e.age_high || (kidAge as number) <= e.age_high)
        );
        if (entry?.dos_low) {
          if (!entry.dos_high || entry.dos_high === entry.dos_low) {
            return `${entry.dos_low} פתילות`;
          }
          return `${entry.dos_low}-${entry.dos_high} פתילות`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      } else if (medicine.type === 'oralDrops') {
        const entry = (medicine as OralDropsMedicine).entries.find(
          e => 'age_low' in e
            ? kidAge !== undefined && kidAge >= (e.age_low as number) &&
              ((e as typeof e & { age_high?: number }).age_high == null ||
                kidAge <= (e as typeof e & { age_high?: number }).age_high!)
            : kidWeight !== undefined && kidWeight >= e.w_low && (e.w_high == null || kidWeight <= e.w_high)
        );
        if (entry?.dos_low) {
          return entry.dos_high && entry.dos_high !== entry.dos_low
            ? `${entry.dos_low}-${entry.dos_high} טיפות`
            : `${entry.dos_low} טיפות`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      } else if (medicine.type === 'inhalers') {
        const entry = (medicine as InhalersMedicine).entries.find(
          e => (kidAge as number) >= e.age_low && (!e.age_high || (kidAge as number) <= e.age_high)
        );
        if (entry?.dos_low) {
          if (!entry.dos_high || entry.dos_high === entry.dos_low) {
            return `${entry.dos_low} שאיפות`;
          }
          return `${entry.dos_low}-${entry.dos_high} שאיפות`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      } else if (medicine.type === 'ointments') {
        const entry = (medicine as OintmentsMedicine).entries.find(
          e => (kidAge as number) >= e.age_low && (!e.age_high || (kidAge as number) <= e.age_high)
        );
        if (entry?.dos_low) {
          if (!entry.dos_high || entry.dos_high === entry.dos_low) {
            return `${entry.dos_low} כמות למריחה`;
          }
          return `${entry.dos_low}-${entry.dos_high} כמות למריחה`;
        }
        return 'תרופה לא תואמת גיל/משקל';
      }    }
    return '';
  }

  static hasEqualValues(data: Medicine[], key1: string, key2: string): boolean {
    if (data.length === 0) return false;

    const firstItem = data[0];

    if (firstItem.type === "suspension") {
      return data.every(item => {
        const suspensionItem = item as SuspensionMedicine;

        if (key1 === "w_low" && key2 === "w_high") {
          return suspensionItem.entries.every(entry => entry[key1] === entry[key2]);
        }

        if (key1 === "perDay_low" && key2 === "perDay_high") {
          return suspensionItem.entries.every(entry => entry[key1] === entry[key2]);
        }

        return true;
      });
    } else if (firstItem.type === "caplets") {
      return data.every(item => {
        const capletItem = item as CapletMedicine;

        if (key1 === "dos_low" && key2 === "dos_high") {
          return capletItem.entries.every(entry => entry[key1] === entry[key2]);
        }

        return true;
      });
    } else if (firstItem.type === "capsules") {
      return data.every(item => {
        const capsuleItem = item as CapsulesMedicine;

        if (key1 === "dos_low" && key2 === "dos_high") {
          return capsuleItem.entries.every(entry => entry[key1] === entry[key2]);
        }

        return true;
      });
    } else if (firstItem.type === "granules") {
      return data.every(item => {
        const granulesItem = item as GranulesMedicine;

        if (key1 === "dos_low" && key2 === "dos_high") {
          return granulesItem.entries.every(entry => entry[key1] === entry[key2]);
        }

        return true;
      });
    } else if (firstItem.type === "suppositories") {
      return data.every(item => {
        const suppositoriesItem = item as SuppositoriesMedicine;
        if (key1 === "dos_low" && key2 === "dos_high") {
          return suppositoriesItem.entries.every(entry => entry[key1] === entry[key2]);
        }
        return true;
      });
    } else if (firstItem.type === "oralDrops") {
      return data.every(item => {
        const oralDropsItem = item as OralDropsMedicine;
        if (key1 === "w_low" && key2 === "w_high") {
          return oralDropsItem.entries.every(entry => entry[key1] === entry[key2]);
        }

        if (key1 === "perDay_low" && key2 === "perDay_high") {
          return oralDropsItem.entries.every(entry => entry[key1] === entry[key2]);
        }
        return true;
      });
    } else if (firstItem.type === "inhalers") {
      return data.every(item => {
        const inhalersItem = item as InhalersMedicine;
        if (key1 === "dos_low" && key2 === "dos_high") {
          return inhalersItem.entries.every(entry => entry[key1] === entry[key2]);
        }
        return true;
      });
    } else if (firstItem.type === "ointments") {
      return data.every(item => {
        const ointmentsItem = item as OintmentsMedicine;
        if (key1 === "dos_low" && key2 === "dos_high") {
          return ointmentsItem.entries.every(entry => entry[key1] === entry[key2]);
        }
        return true;
      });
    }

    return false;
  }
}
