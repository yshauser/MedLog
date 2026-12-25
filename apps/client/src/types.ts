export interface LogEntry {
  id: string;
  logDate: string;
  logHour: string;
  kidName: string;
  temperature: string;
  selectedMedicine: string;
  actualDosage: string;
  familyId?: string;
  kidId?: string;
  medicineId?: string;
  performedBy?: string;
  performedByRole?: 'babysitter';
}

export interface Kid {
  id: string;
  name: string;
  birthDate?: string;
  age?: number;
  weight?: number;
  favoriteMedicine?: string;
  lastUpdated: string;
  familyName: string;
  family: string;
  familyId: string; 
}

export interface DailyTakes {
  date: string;
  takes: boolean[];  // Array of booleans representing each take
}
export interface TaskEntry {
  id: string;
  familyId: string;
  kidId?: string;
  taskUser: string;
  taskLabel: string;
  taskStartDate: string;
  taskEndDate?: string;
  taskDays: number;
  timesPerDay: number;
  timeInDay: string; // can be time, can be breakfast/lunch/supper, can be morning, noon, evening,...
  dose: number;
  doseUnits?: string;
  medicine: string;
  withFood?:string;  // yes,no,irrelevant
  comment?:string;
  takesHistory?:DailyTakes[];
}



export type TreatmentType = 'סבב טיפול' | 'תרופה קבועה';
export type Frequency = 'יומי' | 'שבועי';

////////////////////////////
//// Medicines   ///////////
////////////////////////////
// Core medicine-related types
export enum MedicineType {
  Suspension = "suspension",
  Caplets = "caplets",
  Granules = "granules",
  Capsules = "capsules",
  Suppositories = "suppositories",
  OralDrops = "oralDrops",
  Inhalers = "inhalers",
  Ointments = "ointments",
}

export enum TargetAudience {
  Kids = "kids",
  Adults = "adults",
  All = "all",
}

// Basic medicine interfaces
export interface MedicineBase {
  id: string;
  name: string;
  type: MedicineType;
  targetAudience: string;
  activeIngredient: string;
  activeIngredients?: string[];
  hebName: string;
  visibility?: 'public' | 'private';
  familyIds?: string[];
  prescriptionRequired?: 'yes' | 'no';
  aliases?: {
    name: string;
    hebName: string;
    company: string;
  }[];
}

export interface SuspensionEntry {
  w_low: number;
  w_high?: number;
  dos_low: number;
  dos_high?: number;
  perDay_low: number;
  perDay_high: number;
  maxDay: number;
  maxDayPerKg: number;
  formulaX?: number;
  formulaY?: number;
}

export interface CapletEntry {
  age_low: number;
  age_high?: number;
  dos_low: number;
  dos_high: number;
  hoursInterval_low: number;
  hoursInterval_high: number;
  maxDay: number;
}

export interface GranulesEntry {
  age_low: number;
  age_high?: number;
  dos_low: number;
  dos_high: number;
  hoursInterval_low: number;
  hoursInterval_high: number;
  maxDay: number;
}

export interface CapsulesEntry {
  age_low: number;
  age_high?: number;
  dos_low: number;
  dos_high: number;
  hoursInterval_low: number;
  hoursInterval_high: number;
  maxDay: number;
}

export interface SuppositoriesEntry {
  age_low: number;
  age_high?: number;
  dos_low: number;
  dos_high: number;
  hoursInterval_low: number;
  hoursInterval_high: number;
  maxDay: number;
}

export interface OralDropsEntry {
  w_low: number;
  w_high?: number;
  dos_low: number;
  dos_high?: number;
  perDay_low: number;
  perDay_high: number;
  maxDay: number;
  maxDayPerKg: number;
  formulaX?: number;
  formulaY?: number;
}

export interface InhalersEntry {
  age_low: number;
  age_high?: number;
  dos_low: number;
  dos_high: number;
  hoursInterval_low: number;
  hoursInterval_high: number;
  maxDay: number;
}

export interface OintmentsEntry {
  age_low: number;
  age_high?: number;
  dos_low: number;
  dos_high: number;
  hoursInterval_low: number;
  hoursInterval_high: number;
  maxDay: number;
}

export interface SuspensionMedicine extends MedicineBase {
  type: MedicineType.Suspension;
  concentration: string;
  concentrations?: string[];
  entries: SuspensionEntry[];
}

export interface CapletMedicine extends MedicineBase {
  type: MedicineType.Caplets;
  strength: string;
  entries: CapletEntry[];
}

export interface GranulesMedicine extends MedicineBase {
  type: MedicineType.Granules;
  strength: string;
  entries: GranulesEntry[];
}

export interface CapsulesMedicine extends MedicineBase {
  type: MedicineType.Capsules;
  strength: string;
  entries: CapsulesEntry[];
}

export interface SuppositoriesMedicine extends MedicineBase {
  type: MedicineType.Suppositories;
  strength: string;
  entries: SuppositoriesEntry[];
}

export interface OralDropsMedicine extends MedicineBase {
  type: MedicineType.OralDrops;
  strength: string;
  entries: OralDropsEntry[];
}

export interface InhalersMedicine extends MedicineBase {
  type: MedicineType.Inhalers;
  strength: string;
  entries: InhalersEntry[];
}

export interface OintmentsMedicine extends MedicineBase {
  type: MedicineType.Ointments;
  strength: string;
  entries: OintmentsEntry[];
}

export type Medicine = SuspensionMedicine | CapletMedicine | GranulesMedicine | CapsulesMedicine | SuppositoriesMedicine | OralDropsMedicine | InhalersMedicine | OintmentsMedicine;

////////////////////////////
//// Registration   ////////
////////////////////////////
export interface RegistrationRequest {
  id: string;
  username: string;
  email: string;
  familyName: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  timestamp: Date;
  reviewedBy?: string;
  reviewedAt?: Date;
  rejectionReason?: string;
}

export interface BabysitterAssignment {
  id: string;
  babysitterEmail: string;
  babysitterUsername: string;
  kidId: string;
  kidName: string;
  familyId: string;
  familyName: string;
  createdByOwner: string;
  allowedMedicines: string[];
  allowedTaskIds: string[];
  assignedAt: string;
  expiresAt?: string;
  expiresAtMs?: number;
  privateMedicines?: Medicine[];
  status: 'active' | 'expired' | 'revoked';
  revokedAt?: string;
}

export interface BabysitterActivity {
  id: string;
  assignmentId: string;
  familyId: string;
  kidId: string;
  kidName: string;
  babysitterEmail: string;
  performedBy: string;
  type: 'assigned' | 'unassigned' | 'expired' | 'config_updated' |
    'medicine_given' | 'task_checked' | 'task_unchecked';
  details: string;
  timestamp: string;
}
