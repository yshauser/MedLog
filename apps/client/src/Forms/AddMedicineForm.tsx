import React, { useState, useEffect } from 'react';
import { Plus, Minus, X, RotateCw  } from 'lucide-react';
import {Medicine, MedicineType, TargetAudience, SuspensionEntry, SuspensionMedicine, CapletEntry, CapletMedicine, GranulesEntry, GranulesMedicine, CapsulesEntry, CapsulesMedicine, SuppositoriesEntry, SuppositoriesMedicine, OralDropsEntry, OralDropsMedicine, InhalersEntry, InhalersMedicine, OintmentsEntry, OintmentsMedicine} from '../types';
import { constrainPoint } from '@fullcalendar/core/internal';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../Users/AuthContext';

interface AddMedicineFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (medicine: Medicine) => Promise<void>;
  editingMedicine: Medicine | null;
}

const createEmptySuspensionEntry = (): SuspensionEntry => ({
  w_low: 0,
  dos_low: 0,
  perDay_low: 0,
  perDay_high: 0,
  maxDay: 0,
  maxDayPerKg: 0
});

const createEmptyCapletEntry = (): CapletEntry => ({
  age_low: 0,
  age_high: undefined,
  dos_low: 0,
  dos_high: 0,
  hoursInterval_low: 0,
  hoursInterval_high: 0,
  maxDay: 0
});

const createEmptyGranulesEntry = (): GranulesEntry => ({
  age_low: 0,
  age_high: undefined,
  dos_low: 0,
  dos_high: 0,
  hoursInterval_low: 0,
  hoursInterval_high: 0,
  maxDay: 0
});

const createEmptyCapsulesEntry = (): CapsulesEntry => ({
  age_low: 0,
  age_high: undefined,
  dos_low: 0,
  dos_high: 0,
  hoursInterval_low: 0,
  hoursInterval_high: 0,
  maxDay: 0
});

const createEmptySuppositoriesEntry = (): SuppositoriesEntry => ({
  age_low: 0,
  age_high: undefined,
  dos_low: 0,
  dos_high: 0,
  hoursInterval_low: 0,
  hoursInterval_high: 0,
  maxDay: 0
});

const createEmptyOralDropsEntry = (): OralDropsEntry => ({
  w_low: 0,
  dos_low: 0,
  perDay_low: 0,
  perDay_high: 0,
  maxDay: 0,
  maxDayPerKg: 0
});

const createEmptyInhalersEntry = (): InhalersEntry => ({
  age_low: 0,
  age_high: undefined,
  dos_low: 0,
  dos_high: 0,
  hoursInterval_low: 0,
  hoursInterval_high: 0,
  maxDay: 0
});

const createEmptyOintmentsEntry = (): OintmentsEntry => ({
  age_low: 0,
  age_high: undefined,
  dos_low: 0,
  dos_high: 0,
  hoursInterval_low: 0,
  hoursInterval_high: 0,
  maxDay: 0
});

const createEmptySuspensionMedicine = (id: string): SuspensionMedicine => ({
  id,
  type: MedicineType.Suspension,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  concentration: '',
  concentrations: [''],
  entries: [createEmptySuspensionEntry()]
});

const createEmptyCapletMedicine = (id: string): CapletMedicine => ({
  id,
  type: MedicineType.Caplets,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  strength: '',
  entries: [createEmptyCapletEntry()]
});

const createEmptyGranulesMedicine = (id: string): GranulesMedicine => ({
  id,
  type: MedicineType.Granules,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  strength: '',
  entries: [createEmptyGranulesEntry()]
});

const createEmptyCapsulesMedicine = (id: string): CapsulesMedicine => ({
  id,
  type: MedicineType.Capsules,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  strength: '',
  entries: [createEmptyCapsulesEntry()]
});

const createEmptySuppositoriesMedicine = (id: string): SuppositoriesMedicine => ({
  id,
  type: MedicineType.Suppositories,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  strength: '',
  entries: [createEmptySuppositoriesEntry()]
});

const createEmptyOralDropsMedicine = (id: string): OralDropsMedicine => ({
  id,
  type: MedicineType.OralDrops,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  strength: '',
  entries: [createEmptyOralDropsEntry()]
});

const createEmptyInhalersMedicine = (id: string): InhalersMedicine => ({
  id,
  type: MedicineType.Inhalers,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  strength: '',
  entries: [createEmptyInhalersEntry()]
});

const createEmptyOintmentsMedicine = (id: string): OintmentsMedicine => ({
  id,
  type: MedicineType.Ointments,
  name: '',
  hebName: '',
  activeIngredient: '',
  activeIngredients: [''],
  targetAudience: TargetAudience.Kids,
  prescriptionRequired: 'no',
  strength: '',
  entries: [createEmptyOintmentsEntry()]
});

export const AddMedicineForm: React.FC<AddMedicineFormProps> = ({
  isOpen,
  onClose,
  onSave,
  editingMedicine
  }) => {
  const { t } = useTranslation();
  const { user, families } = useAuth();
  const [formData, setFormData] = useState<Medicine>(createEmptySuspensionMedicine(generateId()));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (editingMedicine) {
      setFormData(editingMedicine);
    } else {
      setFormData(createEmptySuspensionMedicine(generateId()));
    }
  },[editingMedicine]);

  // Function to generate a unique ID
  function generateId() {
      return 'med_' + Date.now().toString();
  }
  
  const handleBasicInfoChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const {name, value} = e.target;
    setFormData(prev => ({
      ...prev,
      [name]:value
    }));
  };

  const handleMedicineTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newType = e.target.value as MedicineType;
    // Reset form data with appropriate type specific fields
    setFormData(
      newType === MedicineType.Suspension
      ? createEmptySuspensionMedicine(generateId())
      : newType === MedicineType.Caplets
      ? createEmptyCapletMedicine(generateId())
      : newType === MedicineType.Granules
      ? createEmptyGranulesMedicine(generateId())
      : newType === MedicineType.Capsules
      ? createEmptyCapsulesMedicine(generateId())
      : newType === MedicineType.Suppositories
      ? createEmptySuppositoriesMedicine(generateId())
      : newType === MedicineType.OralDrops
      ? createEmptyOralDropsMedicine(generateId())
      : newType === MedicineType.Inhalers
      ? createEmptyInhalersMedicine(generateId())
      : createEmptyOintmentsMedicine(generateId())
    );
  };

  const handleEntryChange = (index: number, field: string, value: string) => {
    const numValue = parseFloat(value);
    setFormData(prev => {
      if (prev.type === MedicineType.Suspension) {
        const medicine = prev as SuspensionMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      } else if (prev.type === MedicineType.Caplets) {
        const medicine = prev as CapletMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      } else if (prev.type === MedicineType.Granules) {
        const medicine = prev as GranulesMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      } else if (prev.type === MedicineType.Capsules) {
        const medicine = prev as CapsulesMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      } else if (prev.type === MedicineType.Suppositories) {
        const medicine = prev as SuppositoriesMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      } else if (prev.type === MedicineType.OralDrops) {
        const medicine = prev as OralDropsMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      } else if (prev.type === MedicineType.Inhalers) {
        const medicine = prev as InhalersMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      } else {
        const medicine = prev as OintmentsMedicine;
        const newEntries = [...medicine.entries];
        newEntries[index] = { ...newEntries[index], [field]: numValue };
        return { ...medicine, entries: newEntries };
      }
    });
  };

  const addEntry = () => {
    setFormData(prev => {
      if (prev.type === MedicineType.Suspension) {
        const m = prev as SuspensionMedicine;
        return { ...m, entries: [...m.entries, createEmptySuspensionEntry()] };
      } else if (prev.type === MedicineType.Caplets) {
        const m = prev as CapletMedicine;
        return { ...m, entries: [...m.entries, createEmptyCapletEntry()] };
      } else if (prev.type === MedicineType.Granules) {
        const m = prev as GranulesMedicine;
        return { ...m, entries: [...m.entries, createEmptyGranulesEntry()] };
      } else if (prev.type === MedicineType.Capsules) {
        const m = prev as CapsulesMedicine;
        return { ...m, entries: [...m.entries, createEmptyCapsulesEntry()] };
      } else if (prev.type === MedicineType.Suppositories) {
        const m = prev as SuppositoriesMedicine;
        return { ...m, entries: [...m.entries, createEmptySuppositoriesEntry()] };
      } else if (prev.type === MedicineType.OralDrops) {
        const m = prev as OralDropsMedicine;
        return { ...m, entries: [...m.entries, createEmptyOralDropsEntry()] };
      } else if (prev.type === MedicineType.Inhalers) {
        const m = prev as InhalersMedicine;
        return { ...m, entries: [...m.entries, createEmptyInhalersEntry()] };
      } else {
        const m = prev as OintmentsMedicine;
        return { ...m, entries: [...m.entries, createEmptyOintmentsEntry()] };
      }
    });
  };

  const removeEntry = (index: number) => {
    setFormData(prev => {
      if (prev.type === MedicineType.Suspension) {
        const m = prev as SuspensionMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      } else if (prev.type === MedicineType.Caplets) {
        const m = prev as CapletMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      } else if (prev.type === MedicineType.Granules) {
        const m = prev as GranulesMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      } else if (prev.type === MedicineType.Capsules) {
        const m = prev as CapsulesMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      } else if (prev.type === MedicineType.Suppositories) {
        const m = prev as SuppositoriesMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      } else if (prev.type === MedicineType.OralDrops) {
        const m = prev as OralDropsMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      } else if (prev.type === MedicineType.Inhalers) {
        const m = prev as InhalersMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      } else {
        const m = prev as OintmentsMedicine;
        return { ...m, entries: m.entries.filter((_, i) => i !== index) };
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log ('handle submit', {formData});
    try {
      setErrorMessage(null);
      await onSave(user?.role === 'owner'
        ? { ...formData, visibility: 'private', familyIds: [user.familyId] }
        : formData);
      onReset();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const onReset= () => {
    // Reset form with appropriate type
    setFormData(
      formData.type === MedicineType.Suspension
      ? createEmptySuspensionMedicine(generateId())
      : formData.type === MedicineType.Caplets
      ? createEmptyCapletMedicine(generateId())
      : formData.type === MedicineType.Granules
      ? createEmptyGranulesMedicine(generateId())
      : formData.type === MedicineType.Capsules
      ? createEmptyCapsulesMedicine(generateId())
      : formData.type === MedicineType.Suppositories
      ? createEmptySuppositoriesMedicine(generateId())
      : formData.type === MedicineType.OralDrops
      ? createEmptyOralDropsMedicine(generateId())
      : formData.type === MedicineType.Inhalers
      ? createEmptyInhalersMedicine(generateId())
      : createEmptyOintmentsMedicine(generateId())
    ); 
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
      <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 relative">
        <div className="flex justify-between items-center relative">
          <h2 className="text-2xl font-bold mb-6 text-emerald-600">
            {editingMedicine ? t('addMedicineForm.titleEdit') : t('addMedicineForm.titleAdd')}
          </h2>
        <div className="items-left flex mb-5">
        <button
            onClick={onReset}
            className="text-gray-500 hover:text-gray-700"
            >
            <RotateCw size={24} />
          </button>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
            >
            <X size={24} />
          </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {user?.role === 'admin' && (
            <div className="rounded-xl bg-emerald-50 p-4 space-y-3">
              <label className="block text-sm font-semibold">נראות התרופה</label>
              <select
                value={formData.visibility ?? 'public'}
                onChange={e => setFormData(prev => ({ ...prev, visibility: e.target.value as 'public' | 'private' }))}
                className="w-full p-2 border rounded-lg"
              >
                <option value="public">ציבורית - זמינה לשיוך משפחות</option>
                <option value="private">פרטית - סינון לפי משפחות</option>
              </select>
              {formData.visibility === 'private' && families.filter(f => f.id !== 'admin-family').map(f => (
                <label key={f.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={(formData.familyIds ?? []).includes(f.id)}
                    onChange={e => setFormData(prev => ({
                      ...prev,
                      familyIds: e.target.checked
                        ? [...(prev.familyIds ?? []), f.id]
                        : (prev.familyIds ?? []).filter(id => id !== f.id)
                    }))} />
                  {f.name}
                </label>
              ))}
            </div>
          )}
          {(user?.role === 'owner' || formData.visibility === 'private') && (
            <p role="note" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
              חשוב: הסינון למשפחות פועל כרגע בממשק בלבד. כל עוד הרשאות Firestore אינן מוגבלות לפי משפחה, אין לשמור כאן מידע תרופתי רגיש.
            </p>
          )}
          <div className="space-y-4">
            <select
              value={formData.type}
              onChange={handleMedicineTypeChange}
              className="w-full p-2 border rounded"
            >
              <option value="suspension">{t('addMedicineForm.suspension')}</option>
              <option value="caplets">{t('addMedicineForm.caplets')}</option>
              <option value="granules">{t('addMedicineForm.granules')}</option>
              <option value="capsules">{t('addMedicineForm.capsules')}</option>
              <option value="suppositories">{t('addMedicineForm.suppositories')}</option>
              <option value="oralDrops">{t('addMedicineForm.oralDrops')}</option>
              <option value="inhalers">{t('addMedicineForm.inhalers')}</option>
              <option value="ointments">{t('addMedicineForm.ointments')}</option>
            </select>

            <select
              name="targetAudience"
              value={formData.targetAudience}
              onChange={handleBasicInfoChange}
              className="w-full p-2 border rounded"
              required
              >
                <option value="ילדים">{t('addMedicineForm.kids')}</option>
                <option value="מבוגרים">{t('addMedicineForm.adults')}</option>
                <option value="כולם">{t('addMedicineForm.all')}</option>
            </select>

            <input
              type="text"
              name="name"
              placeholder={t('addMedicineForm.namePlaceholder')}
              value={formData.name}
              onChange={handleBasicInfoChange}
              className="w-full p-2 border rounded"
              required
            />

            <input
              type="text"
              name="hebName"
              placeholder={t('addMedicineForm.hebNamePlaceholder')}
              value={formData.hebName}
              onChange={handleBasicInfoChange}
              className="w-full p-2 border rounded"
              required
            />

            {(formData.activeIngredients ?? [formData.activeIngredient]).map((ingredient, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  placeholder={t('addMedicineForm.ingredientPlaceholder')}
                  value={ingredient}
                  onChange={(e) => {
                    const updated = [...(formData.activeIngredients ?? [formData.activeIngredient])];
                    updated[idx] = e.target.value;
                    setFormData(prev => ({ ...prev, activeIngredients: updated, activeIngredient: updated[0] }));
                  }}
                  className="flex-1 p-2 border rounded"
                  required={idx === 0}
                />
                {idx > 0 && (
                  <button type="button" onClick={() => {
                    const updated = (formData.activeIngredients ?? []).filter((_, i) => i !== idx);
                    setFormData(prev => ({ ...prev, activeIngredients: updated, activeIngredient: updated[0] ?? '' }));
                  }} className="p-2 text-red-500 hover:text-red-700"><Minus size={16} /></button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setFormData(prev => ({ ...prev, activeIngredients: [...(prev.activeIngredients ?? [prev.activeIngredient]), ''] }))} className="text-sm text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
              <Plus size={14} /> {t('addMedicineForm.addIngredient')}
            </button>

            {formData.type === 'suspension' ? (
              <>
                {((formData as SuspensionMedicine).concentrations ?? [(formData as SuspensionMedicine).concentration]).map((conc, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      placeholder={t('addMedicineForm.concentrationPlaceholder')}
                      value={conc}
                      onChange={(e) => {
                        const updated = [...((formData as SuspensionMedicine).concentrations ?? [(formData as SuspensionMedicine).concentration])];
                        updated[idx] = e.target.value;
                        setFormData(prev => ({ ...prev, concentrations: updated, concentration: updated[0] }));
                      }}
                      className="flex-1 p-2 border rounded"
                      required={idx === 0}
                    />
                    {idx > 0 && (
                      <button type="button" onClick={() => {
                        const updated = ((formData as SuspensionMedicine).concentrations ?? []).filter((_, i) => i !== idx);
                        setFormData(prev => ({ ...prev, concentrations: updated, concentration: updated[0] ?? '' }));
                      }} className="p-2 text-red-500 hover:text-red-700"><Minus size={16} /></button>
                    )}
                  </div>
                ))}
                <button type="button" onClick={() => setFormData(prev => ({ ...prev, concentrations: [...((prev as SuspensionMedicine).concentrations ?? [(prev as SuspensionMedicine).concentration]), ''] }))} className="text-sm text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
                  <Plus size={14} /> {t('addMedicineForm.addConcentration')}
                </button>
              </>
            ) : (  // for both formData.type === 'caplets' and 'granules'
              <input
                type="text"
                name="strength"
                placeholder={t('addMedicineForm.strengthPlaceholder')}
                value={(formData as CapletMedicine).strength}
                onChange={handleBasicInfoChange}
                className="w-full p-2 border rounded"
                required
              />
            )}

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.prescriptionRequired === 'yes'}
                onChange={(e) => setFormData(prev => ({ ...prev, prescriptionRequired: e.target.checked ? 'yes' : 'no' }))}
                className="w-4 h-4"
              />
              <span>{t('addMedicineForm.prescriptionRequired')}</span>
            </label>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">{t('addMedicineForm.dosages')}</h3>
              <button
                type="button"
                onClick={addEntry}
                className="p-2 text-emerald-600 hover:text-emerald-700"
                >
                <Plus size={20} />
              </button>
            </div>

            {formData.entries.map((entry, index) => (
              <div key={index} className="p-4 border rounded space-y-4">
                {(formData.type === 'suspension' || formData.type === 'oralDrops') ? (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <input
                        type="number"
                        placeholder={t('addMedicineForm.weightMin')}
                        value={formData.entries[index].w_low || ''}
                        onChange={(e) => handleEntryChange(index, 'w_low', e.target.value)}
                        className="p-2 border rounded"
                        required
                      />
                      <input
                        type="number"
                        placeholder={t('addMedicineForm.weightMax')}
                        value={formData.entries[index].w_high || ''}
                        onChange={(e) => handleEntryChange(index, 'w_high', e.target.value)}
                        className="p-2 border rounded"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <input
                        type="number"
                        placeholder={t(formData.type === 'oralDrops' ? 'addMedicineForm.dosageDrops' : 'addMedicineForm.dosageMl')}
                        value={(formData.entries[index] as SuspensionEntry).dos_low || ''}
                        onChange={(e) => handleEntryChange(index, 'dos_low', e.target.value)}
                        className="p-2 border rounded"
                        required
                      />
                      <input
                        type="number"
                        placeholder={t(formData.type === 'oralDrops' ? 'addMedicineForm.dosageDropsMax' : 'addMedicineForm.dosageMlMax')}
                        value={(formData.entries[index] as SuspensionEntry).dos_high || ''}
                        onChange={(e) => handleEntryChange(index, 'dos_high', e.target.value)}
                        className="p-2 border rounded"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          placeholder={t('addMedicineForm.timesMin')}
                          value={formData.entries[index].perDay_low || ''}
                          onChange={(e) => handleEntryChange(index, 'perDay_low', e.target.value)}
                          className="p-2 border rounded"
                          required
                        />
                        <input
                          type="number"
                          placeholder={t('addMedicineForm.timesMax')}
                          value={formData.entries[index].perDay_high || ''}
                          onChange={(e) => handleEntryChange(index, 'perDay_high', e.target.value)}
                          className="p-2 border rounded"
                          required
                        />
                      </div>
                    </div>
                    {((formData.entries[index] as SuspensionEntry).formulaX !== undefined || (formData.entries[index] as SuspensionEntry).formulaY !== undefined) ? (
                      <div className="space-y-2 p-3 bg-emerald-50 border border-emerald-200 rounded">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            placeholder={t(formData.type === 'oralDrops' ? 'addMedicineForm.formulaXDrops' : 'addMedicineForm.formulaX')}
                            value={(formData.entries[index] as SuspensionEntry).formulaX ?? ''}
                            onChange={(e) => handleEntryChange(index, 'formulaX', e.target.value)}
                            className="p-2 border rounded"
                          />
                          <input
                            type="number"
                            placeholder={t(formData.type === 'oralDrops' ? 'addMedicineForm.formulaYDrops' : 'addMedicineForm.formulaY')}
                            value={(formData.entries[index] as SuspensionEntry).formulaY ?? ''}
                            onChange={(e) => handleEntryChange(index, 'formulaY', e.target.value)}
                            className="p-2 border rounded"
                          />
                        </div>
                        {((formData.entries[index] as SuspensionEntry).formulaX || (formData.entries[index] as SuspensionEntry).formulaY) ? (
                          <p className="text-sm text-emerald-700 font-medium">
                            {t('addMedicineForm.formulaPreview')}: {(formData.entries[index] as SuspensionEntry).formulaX ?? '?'} {formData.type === 'oralDrops' ? 'טיפות' : 'מ"ל'} ל-{(formData.entries[index] as SuspensionEntry).formulaY ?? '?'} ק"ג ליום
                          </p>
                        ) : null}
                        <button type="button" onClick={() => setFormData(prev => {
                          const entries = [...prev.entries] as typeof prev.entries;
                          const e = { ...entries[index] } as SuspensionEntry;
                          delete e.formulaX;
                          delete e.formulaY;
                          (entries as SuspensionEntry[])[index] = e;
                          return { ...prev, entries } as Medicine;
                        })} className="text-xs text-red-500 hover:text-red-700">
                          הסר נוסחה
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setFormData(prev => {
                        const entries = [...prev.entries];
                        (entries as SuspensionEntry[])[index] = { ...(entries[index] as SuspensionEntry), formulaX: 0, formulaY: 0 };
                        return { ...prev, entries } as Medicine;
                      })} className="text-sm text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
                        <Plus size={14} /> {t('addMedicineForm.formulaAddToggle')}
                      </button>
                    )}
                  </>
                ) : ( // for both formData.type === 'caplets' and 'granules'
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <input
                        type="number"
                        placeholder={t('addMedicineForm.ageMin')}
                        value={formData.entries[index].age_low || ''}
                        onChange={(e) => handleEntryChange(index, 'age_low', e.target.value)}
                        className="p-2 border rounded"
                        required
                      />
                      <input
                        type="number"
                        placeholder={t('addMedicineForm.ageMax')}
                        value={formData.entries[index].age_high || ''}
                        onChange={(e) => handleEntryChange(index, 'age_high', e.target.value)}
                        className="p-2 border rounded"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          placeholder={t('addMedicineForm.dosageMin')}
                          value={formData.entries[index].dos_low || ''}
                          onChange={(e) => handleEntryChange(index, 'dos_low', e.target.value)}
                          className="p-2 border rounded"
                          required
                        />
                        <input
                          type="number"
                          placeholder={t('addMedicineForm.dosageMax')}
                          value={formData.entries[index].dos_high || ''}
                          onChange={(e) => handleEntryChange(index, 'dos_high', e.target.value)}
                          className="p-2 border rounded"
                          required
                        />
                      </div>
                      <input
                        type="number"
                        placeholder={t('addMedicineForm.maxPerDay')}
                        value={entry.maxDay || ''}
                        onChange={(e) => handleEntryChange(index, 'maxDay', e.target.value)}
                        className="p-2 border rounded"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder={t('addMedicineForm.hoursMin')}
                        value={formData.entries[index].hoursInterval_low || ''}
                        onChange={(e) => handleEntryChange(index, 'hoursInterval_low', e.target.value)}
                        className="p-2 border rounded"
                        required
                      />
                      <input
                        type="number"
                        placeholder={t('addMedicineForm.hoursMax')}
                        value={formData.entries[index].hoursInterval_high || ''}
                        onChange={(e) => handleEntryChange(index, 'hoursInterval_high', e.target.value)}
                        className="p-2 border rounded"
                        required
                      />
                    </div>
                  </>
                )}

                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => removeEntry(index)}
                    className="p-2 text-red-600 hover:text-red-700"
                  >
                    <Minus size={20} />
                  </button>
                )}
              </div>
            ))}
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-100 border border-red-400 text-red-800 rounded flex justify-between items-start">
              <span>{errorMessage}</span>
              <button type="button" onClick={() => setErrorMessage(null)} className="ml-4 text-red-600 hover:text-red-800 font-bold">✕</button>
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              className="flex-1 bg-emerald-600 text-white p-3 rounded hover:bg-emerald-700 transition-colors"
            >
              {editingMedicine ? t('addMedicineForm.saveChanges') : t('addMedicineForm.addMedicine')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-200 text-gray-700 p-3 rounded hover:bg-gray-300 transition-colors"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddMedicineForm;