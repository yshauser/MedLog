import React, { useEffect, useState } from 'react';
import {useNavigate} from 'react-router-dom';
import { SuspensionMedicine, CapletMedicine, GranulesMedicine, MedicineType, TargetAudience, CapsulesMedicine, SuppositoriesMedicine, OralDropsMedicine, InhalersMedicine, OintmentsMedicine } from '../types';
import { MedicineManager, MedicineGroup } from '../services/medicineManager';
import { useAuth } from '../Users/AuthContext';
import { canUseMedicine } from '../services/medicineAccess';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { intervalLabel } from '../services/intervalLabel';

type OrganizationType = 'type' | 'audience';

export const MedicinesPage = () => {
  const navigate = useNavigate();
  const {user, getCurrentUserFamily, setFamilyMedicines} = useAuth();
  const { isOnline } = useNetworkStatus();
  const [showCatalog, setShowCatalog] = useState(false);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const [, setCatalogRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setCatalogRevision(value => value + 1);
    window.addEventListener('medlog:medicines-updated', refresh);
    return () => window.removeEventListener('medlog:medicines-updated', refresh);
  }, []);
  const allGroups = MedicineManager.getMedicineGroups();
  const publicMedicines = allGroups.map(group => group.data[0]).filter(m => m.visibility !== 'private');
  const family = getCurrentUserFamily();
  const visibleGroups = allGroups.filter(group =>
    user && canUseMedicine(group.data[0], user.familyId, family?.medicineIds, user.role === 'admin'));

  const openCatalog = () => {
    setChosenIds(family?.medicineIds ?? publicMedicines.map(m => m.id));
    setCatalogError('');
    setShowCatalog(true);
  };

  const saveCatalog = async () => {
    if (!user) return;
    setSavingCatalog(true);
    try {
      await setFamilyMedicines(user.familyId, chosenIds);
      setShowCatalog(false);
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : 'לא ניתן לשמור');
    } finally {
      setSavingCatalog(false);
    }
  };
  const [selectedType, setSelectedType] = useState<MedicineType |TargetAudience| null>(null);
  const [selectedMedicine, setSelectedMedicine] = useState<MedicineGroup | null>(null);
  // const [showAddForm, setShowAddForm] = useState(false);
  const [organizationMethod, setOrganizationMethod] = useState<OrganizationType>('type');

  const handleBackClick = () => {
    if (selectedMedicine) {
      setSelectedMedicine(null);
    } else if (selectedType) {
      setSelectedType(null);
    }
  };

  const medicineLabels: Record<MedicineType, string> = {
    [MedicineType.Suspension]: 'תרחיפים',
    [MedicineType.Caplets]: 'קפליות',
    [MedicineType.Granules]: 'גרנולות',
    [MedicineType.Capsules]: 'קפסולות',
    [MedicineType.Suppositories]: 'פתילות',
    [MedicineType.OralDrops]: 'טיפות',
    [MedicineType.Inhalers]: 'משאפים',
    [MedicineType.Ointments]: 'משחות',
  };

  return (
    <main className="flex-1 flex flex-col p-4 bg-white overflow-auto">
      <h1 className="text-2xl text-emerald-600 mb-6 text-center">תרופות</h1>
      {user?.role === 'owner' && <button type="button" onClick={openCatalog} disabled={!isOnline}
        className="self-center mb-5 rounded-full border border-emerald-500 px-5 py-2 text-emerald-800 disabled:opacity-50">
        בחירת תרופות למשפחה
      </button>}
      {showCatalog && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <section className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md max-h-[85vh] overflow-y-auto" role="dialog" aria-modal="true" aria-label="בחירת תרופות למשפחה">
            <h2 className="text-xl font-bold text-emerald-800 mb-2">התרופות שלנו</h2>
            <p className="text-sm text-slate-600 mb-4">בחרו מהמאגר הציבורי את התרופות שיופיעו למשפחה.</p>
            <div className="space-y-2">
              {publicMedicines.map(m => <label key={m.id} className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50">
                <input type="checkbox" checked={chosenIds.includes(m.id)}
                  onChange={e => setChosenIds(prev => e.target.checked ? [...prev, m.id] : prev.filter(id => id !== m.id))} />
                <span>{m.hebName}</span>
              </label>)}
            </div>
            {catalogError && <p role="alert" className="text-red-700 mt-3">{catalogError}</p>}
            <div className="flex gap-3 mt-5">
              <button type="button" disabled={savingCatalog} onClick={saveCatalog} className="bg-emerald-600 text-white rounded-xl px-5 py-2">שמור בחירה</button>
              <button type="button" onClick={() => setShowCatalog(false)} className="rounded-xl px-5 py-2 bg-slate-100">ביטול</button>
            </div>
          </section>
        </div>
      )}

      {/* Organization Method Selection */}
      {!selectedType && !selectedMedicine && (
        <div className="w-full max-w-md mx-auto mb-6">
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => setOrganizationMethod('type')}
              className={`p-2 rounded ${
                organizationMethod === 'type' 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              לפי סוג תרופה
            </button>
            <button
              onClick={() => setOrganizationMethod('audience')}
              className={`p-2 rounded ${
                organizationMethod === 'audience' 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              לפי קהל יעד
            </button>
          </div>
        </div>
      )}

      {/* Back Button */}
      {(selectedType || selectedMedicine) && (
        <button
          onClick={handleBackClick}
          className="mb-4 text-emerald-600 hover:text-emerald-700 flex items-center gap-2"
        >
          <span>←</span> חזור {selectedMedicine ? 'לרשימה' : 'לסוגי תרופות'}
        </button>
      )}

      
      {/* Medicine Categories Selection */}
      {!selectedType && !selectedMedicine && (
        <div className="flex flex-col gap-4 w-full max-w-md mx-auto">
          <h2 className="text-xl text-emerald-600 mb-2 text-center">
            {organizationMethod === 'type' ? 'בחר סוג תרופה' : 'בחר קהל יעד'}
          </h2>
          {organizationMethod === 'type' ? (
            Object.values(MedicineType).filter(type => visibleGroups.some(group => group.data[0].type === type)).map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                className="bg-emerald-600 text-white p-4 rounded-lg shadow-md hover:bg-emerald-700 transition-colors text-right"
              >
                {medicineLabels[type] || type}
              </button>
            ))
          ) : (
            Object.values(TargetAudience)
            .filter((type) => type !== TargetAudience.All) // Exculde All 
            .map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                className="bg-emerald-600 text-white p-4 rounded-lg shadow-md hover:bg-emerald-700 transition-colors text-right"
              >
                {type === TargetAudience.Adults ? 'מבוגרים' : 'ילדים' }
              </button>
            )))}
        </div>
      )}

      {/* Medicine List By Category */}
      {selectedType && !selectedMedicine && (
        <div className="flex flex-col gap-4 w-full max-w-md mx-auto">
          <h2 className="text-xl text-emerald-600 mb-2 text-center">
            {selectedType === MedicineType.Suspension ? 'תרחיפים' : 
             selectedType === MedicineType.Caplets ? 'קפליות' : 
             selectedType === MedicineType.Granules ? 'גרנולות' : 
             selectedType === MedicineType.Capsules ? 'קפסולות' : 
             selectedType === MedicineType.Suppositories ? 'פתילות' : 
             selectedType === MedicineType.OralDrops ? 'טיפות' : 
             selectedType === MedicineType.Inhalers ? 'משאפים' : 
             selectedType === MedicineType.Ointments ? 'משחות' : 
             selectedType === 'kids' ? 'תרופות לילדים' : 'תרופות למבוגרים'}
          </h2>
          {(organizationMethod === 'type' 
            ? visibleGroups.filter(group => group.data[0].type === selectedType)
            : MedicineManager.findMedicinesByTargetAudience(selectedType as string).filter(group =>
                visibleGroups.some(visible => visible.data[0].id === group.data[0].id))
          ).map((medicineGroup) => (
            <button
              key={medicineGroup.name}
              onClick={() => setSelectedMedicine(medicineGroup)}
              className="bg-emerald-600 text-white p-4 rounded-lg shadow-md hover:bg-emerald-700 transition-colors text-right"
            >
              {medicineGroup.name}
            </button>
          ))}
        </div>
      )}

      {/* Medicine Details Table */}
      {selectedMedicine && (
        <div className="w-full mb-8">
          <h2 className="text-xl text-emerald-600 mb-2">{selectedMedicine.name}</h2>
          <p className={`text-sm font-medium mb-1 ${selectedMedicine.data[0].prescriptionRequired === 'yes' ? 'text-red-600' : 'text-green-600'}`}>
            {selectedMedicine.data[0].prescriptionRequired === 'yes' ? 'חייב מרשם רופא' : 'תרופה ללא מרשם'}
          </p>
          <p className="text-sm text-gray-600 mb-4">
            חומר פעיל: {(selectedMedicine.data[0].activeIngredients && selectedMedicine.data[0].activeIngredients.length > 0 ? selectedMedicine.data[0].activeIngredients : [selectedMedicine.data[0].activeIngredient]).join(', ')}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-emerald-100">
                  {selectedMedicine.data[0].type === "suspension" ? (
                    <>
                      {MedicineManager.hasEqualValues(selectedMedicine.data, 'w_low', 'w_high') ? (
                        <th className="border p-2 text-right">משקל (ק״ג)</th>
                      ) : (
                        <>
                          <th className="border p-2 text-right">משקל מינימום (ק״ג)</th>
                          <th className="border p-2 text-right">משקל מקסימום (ק״ג)</th>
                        </>
                      )}
                      <th className="border p-2 text-right">מינון (מ״ל)</th>
                      <th className="border p-2 text-right">פעמים ביום</th>
                    </>
                  ) : selectedMedicine.data[0].type === "caplets" ? (
                    <>
                      <th className="border p-2 text-right">גיל מינימום (שנים)</th>
                      <th className="border p-2 text-right">גיל מקסימום (שנים)</th>
                      <th className="border p-2 text-right">מינון (קפליות)</th>
                      <th className="border p-2 text-right">שעות בין מינונים</th>
                      <th className="border p-2 text-right">מקסימום ליום</th>
                    </>
                  ) : selectedMedicine.data[0].type === "granules" ? (
                    <>
                      <th className="border p-2 text-right">גיל מינימום (שנים)</th>
                      <th className="border p-2 text-right">גיל מקסימום (שנים)</th>
                      <th className="border p-2 text-right">מינון (גרנולות)</th>
                      <th className="border p-2 text-right">שעות בין מינונים</th>
                      <th className="border p-2 text-right">מקסימום ביום</th>
                    </>
                    ) : selectedMedicine.data[0].type === "capsules" ? (
                    <>
                      <th className="border p-2 text-right">גיל מינימום (שנים)</th>
                      <th className="border p-2 text-right">גיל מקסימום (שנים)</th>
                      <th className="border p-2 text-right">מינון (קפסולות)</th>
                      <th className="border p-2 text-right">שעות בין מינונים</th>
                      <th className="border p-2 text-right">מקסימום ליום</th>
                    </>
                  ) : selectedMedicine.data[0].type === "suppositories" ? (
                    <>
                      <th className="border p-2 text-right">גיל מינימום (שנים)</th>
                      <th className="border p-2 text-right">גיל מקסימום (שנים)</th>
                      <th className="border p-2 text-right">מינון (פתילות)</th>
                      <th className="border p-2 text-right">שעות בין מינונים</th>
                      <th className="border p-2 text-right">מקסימום ליום</th>
                    </>
                  ) : selectedMedicine.data[0].type === "oralDrops" ? (
                    <>
                      <th className="border p-2 text-right">משקל מינימום (ק״ג)</th>
                      <th className="border p-2 text-right">משקל מקסימום (ק״ג)</th>
                      <th className="border p-2 text-right">מינון (טיפות)</th>
                      <th className="border p-2 text-right">פעמים ביום</th>
                      <th className="border p-2 text-right">מקסימום ליום</th>
                    </>
                  ) : selectedMedicine.data[0].type === "inhalers" ? (
                    <>
                      <th className="border p-2 text-right">גיל מינימום (שנים)</th>
                      <th className="border p-2 text-right">גיל מקסימום (שנים)</th>
                      <th className="border p-2 text-right">מינון (שאיפות)</th>
                      <th className="border p-2 text-right">שעות בין מינונים</th>
                      <th className="border p-2 text-right">מקסימום ליום</th>
                    </>
                  ) : selectedMedicine.data[0].type === "ointments" ? (
                    <>
                      <th className="border p-2 text-right">גיל מינימום (שנים)</th>
                      <th className="border p-2 text-right">גיל מקסימום (שנים)</th>
                      <th className="border p-2 text-right">כמות למריחה</th>
                      <th className="border p-2 text-right">שעות בין מינונים</th>
                      <th className="border p-2 text-right">מקסימום ליום</th>
                    </>
                  ) : null}            
                </tr>
              </thead>
              <tbody>
              {selectedMedicine?.data[0].entries.map((item: SuspensionMedicine["entries"][0] | CapletMedicine["entries"][0] | GranulesMedicine["entries"][0] | CapsulesMedicine["entries"][0] | SuppositoriesMedicine["entries"][0] | OralDropsMedicine["entries"][0] | InhalersMedicine["entries"][0] | OintmentsMedicine["entries"][0], index: number) => (
                  <tr key={index} className="hover:bg-gray-50">
                    {selectedMedicine.data[0].type === "suspension" ? (
                      (item as SuspensionMedicine["entries"][0]) && (
                        <>
                          {MedicineManager.hasEqualValues(selectedMedicine.data, 'w_low', 'w_high') ? (
                            <td className="border p-2 text-right">{(item as SuspensionMedicine["entries"][0]).w_low}</td>
                          ) : (
                            <>
                              <td className="border p-2 text-right">{(item as SuspensionMedicine["entries"][0]).w_low}</td>
                              <td className="border p-2 text-right">{(item as SuspensionMedicine["entries"][0]).w_high ?? '∞'}</td>
                            </>
                          )}
                          <td className="border p-2 text-right">
                            {(item as SuspensionMedicine["entries"][0]).dos_high && (item as SuspensionMedicine["entries"][0]).dos_high !== (item as SuspensionMedicine["entries"][0]).dos_low
                              ? `${(item as SuspensionMedicine["entries"][0]).dos_low}–${(item as SuspensionMedicine["entries"][0]).dos_high}`
                              : (item as SuspensionMedicine["entries"][0]).dos_low}
                          </td>
                          {MedicineManager.hasEqualValues(selectedMedicine.data, 'perDay_low', 'perDay_high') ? (
                            <td className="border p-2 text-right">{(item as SuspensionMedicine["entries"][0]).perDay_low}</td>
                          ) : (
                            <>
                              <td className="border p-2 text-right">{(item as SuspensionMedicine["entries"][0]).perDay_high} - {(item as SuspensionMedicine["entries"][0]).perDay_low}</td>
                            </>
                          )}
                          {(item as SuspensionMedicine["entries"][0]).formulaX ? (
                            <td className="border p-2 text-right text-emerald-700" colSpan={99}>{(item as SuspensionMedicine["entries"][0]).formulaX} מ&quot;ל ל-{(item as SuspensionMedicine["entries"][0]).formulaY} ק&quot;ג ליום</td>
                          ) : null}
                        </>
                      )
                    ) : selectedMedicine.data[0].type === "caplets" ? (
                      <>
                        <td className="border p-2 text-right">{(item as CapletMedicine["entries"][0]).age_low}</td>
                        <td className="border p-2 text-right">{(item as CapletMedicine["entries"][0]).age_high ? ((item as CapletMedicine["entries"][0]).age_high):('∞')}</td>
                        {(item as CapletMedicine["entries"][0]).dos_high === (item as CapletMedicine["entries"][0]).dos_low ? (
                          <td className="border p-2 text-right">{(item as CapletMedicine["entries"][0]).dos_low}</td>
                        ) : (
                          <td className="border p-2 text-right">
                            {(item as CapletMedicine["entries"][0]).dos_high} - {(item as CapletMedicine["entries"][0]).dos_low}
                          </td>
                        )}
                        <td className="border p-2 text-right">
                          {intervalLabel((item as CapletMedicine["entries"][0]).hoursInterval_low, (item as CapletMedicine["entries"][0]).hoursInterval_high)}
                        </td>
                        <td className="border p-2 text-right">{(item as CapletMedicine["entries"][0]).maxDay}</td>
                      </>
                      ) : selectedMedicine.data[0].type === "granules" ? (
                        <>
                          <td className="border p-2 text-right">{(item as GranulesMedicine["entries"][0]).age_low}</td>
                          <td className="border p-2 text-right">{(item as GranulesMedicine["entries"][0]).age_high ? ((item as GranulesMedicine["entries"][0]).age_high):('∞')}</td>
                          {(item as GranulesMedicine["entries"][0]).dos_high === (item as GranulesMedicine["entries"][0]).dos_low ? (
                            <td className="border p-2 text-right">{(item as GranulesMedicine["entries"][0]).dos_low}</td>
                          ) : (
                            <td className="border p-2 text-right">
                              {(item as GranulesMedicine["entries"][0]).dos_high} - {(item as GranulesMedicine["entries"][0]).dos_low}
                            </td>
                          )}
                          <td className="border p-2 text-right">
                            {intervalLabel((item as GranulesMedicine["entries"][0]).hoursInterval_low, (item as GranulesMedicine["entries"][0]).hoursInterval_high)}
                          </td>
                          <td className="border p-2 text-right">{(item as GranulesMedicine["entries"][0]).maxDay}</td>
                        </>
                        ) : selectedMedicine.data[0].type === "capsules" ? (
                      <>
                        <td className="border p-2 text-right">{(item as CapsulesMedicine["entries"][0]).age_low}</td>
                        <td className="border p-2 text-right">{(item as CapsulesMedicine["entries"][0]).age_high ? ((item as CapletMedicine["entries"][0]).age_high):('∞')}</td>
                        {(item as CapsulesMedicine["entries"][0]).dos_high === (item as CapsulesMedicine["entries"][0]).dos_low ? (
                          <td className="border p-2 text-right">{(item as CapsulesMedicine["entries"][0]).dos_low}</td>
                        ) : (
                          <td className="border p-2 text-right">
                            {(item as CapsulesMedicine["entries"][0]).dos_high} - {(item as CapsulesMedicine["entries"][0]).dos_low}
                          </td>
                        )}
                        <td className="border p-2 text-right">
                          {intervalLabel((item as CapsulesMedicine["entries"][0]).hoursInterval_low, (item as CapsulesMedicine["entries"][0]).hoursInterval_high)}
                        </td>
                        <td className="border p-2 text-right">{(item as CapsulesMedicine["entries"][0]).maxDay}</td>
                      </>
                    ) : selectedMedicine.data[0].type === "suppositories" ? (
                      <>
                        <td className="border p-2 text-right">{(item as SuppositoriesMedicine["entries"][0]).age_low}</td>
                        <td className="border p-2 text-right">{(item as SuppositoriesMedicine["entries"][0]).age_high ? ((item as SuppositoriesMedicine["entries"][0]).age_high) : ('∞')}</td>
                        {(item as SuppositoriesMedicine["entries"][0]).dos_high === (item as SuppositoriesMedicine["entries"][0]).dos_low ? (
                          <td className="border p-2 text-right">{(item as SuppositoriesMedicine["entries"][0]).dos_low}</td>
                        ) : (
                          <td className="border p-2 text-right">
                            {(item as SuppositoriesMedicine["entries"][0]).dos_high} - {(item as SuppositoriesMedicine["entries"][0]).dos_low}
                          </td>
                        )}
                        <td className="border p-2 text-right">
                          {intervalLabel((item as SuppositoriesMedicine["entries"][0]).hoursInterval_low, (item as SuppositoriesMedicine["entries"][0]).hoursInterval_high)}
                        </td>
                        <td className="border p-2 text-right">{(item as SuppositoriesMedicine["entries"][0]).maxDay}</td>
                      </>
                    ) : selectedMedicine.data[0].type === "oralDrops" ? (
                      <>
                        <td className="border p-2 text-right">{(item as OralDropsMedicine["entries"][0]).w_low}</td>
                        <td className="border p-2 text-right">{(item as OralDropsMedicine["entries"][0]).w_high ? ((item as OralDropsMedicine["entries"][0]).w_high) : ('∞')}</td>
                        <td className="border p-2 text-right">
                          {(item as OralDropsMedicine["entries"][0]).dos_high && (item as OralDropsMedicine["entries"][0]).dos_high !== (item as OralDropsMedicine["entries"][0]).dos_low
                            ? `${(item as OralDropsMedicine["entries"][0]).dos_low}–${(item as OralDropsMedicine["entries"][0]).dos_high}`
                            : (item as OralDropsMedicine["entries"][0]).dos_low}
                        </td>
                        {(item as OralDropsMedicine["entries"][0]).perDay_high === (item as OralDropsMedicine["entries"][0]).perDay_low ? (
                          <td className="border p-2 text-right">{(item as OralDropsMedicine["entries"][0]).perDay_low}</td>
                        ) : (
                          <td className="border p-2 text-right">
                            {(item as OralDropsMedicine["entries"][0]).perDay_high} - {(item as OralDropsMedicine["entries"][0]).perDay_low}
                          </td>
                        )}
                        <td className="border p-2 text-right">{(item as OralDropsMedicine["entries"][0]).maxDay}</td>
                        {(item as OralDropsMedicine["entries"][0]).formulaX ? (
                          <td className="border p-2 text-right text-emerald-700">{(item as OralDropsMedicine["entries"][0]).formulaX} טיפות ל-{(item as OralDropsMedicine["entries"][0]).formulaY} ק&quot;ג ליום</td>
                        ) : null}
                      </>
                    ) : selectedMedicine.data[0].type === "inhalers" ? (
                      <>
                        <td className="border p-2 text-right">{(item as InhalersMedicine["entries"][0]).age_low}</td>
                        <td className="border p-2 text-right">{(item as InhalersMedicine["entries"][0]).age_high ? ((item as InhalersMedicine["entries"][0]).age_high) : ('∞')}</td>
                        {(item as InhalersMedicine["entries"][0]).dos_high === (item as InhalersMedicine["entries"][0]).dos_low ? (
                          <td className="border p-2 text-right">{(item as InhalersMedicine["entries"][0]).dos_low}</td>
                        ) : (
                          <td className="border p-2 text-right">
                            {(item as InhalersMedicine["entries"][0]).dos_high} - {(item as InhalersMedicine["entries"][0]).dos_low}
                          </td>
                        )}
                        <td className="border p-2 text-right">
                          {intervalLabel((item as InhalersMedicine["entries"][0]).hoursInterval_low, (item as InhalersMedicine["entries"][0]).hoursInterval_high)}
                        </td>
                        <td className="border p-2 text-right">{(item as InhalersMedicine["entries"][0]).maxDay}</td>
                      </>
                    ) : selectedMedicine.data[0].type === "ointments" ? (
                      <>
                        <td className="border p-2 text-right">{(item as OintmentsMedicine["entries"][0]).age_low}</td>
                        <td className="border p-2 text-right">{(item as OintmentsMedicine["entries"][0]).age_high ? ((item as OintmentsMedicine["entries"][0]).age_high) : ('∞')}</td>
                        {(item as OintmentsMedicine["entries"][0]).dos_high === (item as OintmentsMedicine["entries"][0]).dos_low ? (
                          <td className="border p-2 text-right">{(item as OintmentsMedicine["entries"][0]).dos_low}</td>
                        ) : (
                          <td className="border p-2 text-right">
                            {(item as OintmentsMedicine["entries"][0]).dos_high} - {(item as OintmentsMedicine["entries"][0]).dos_low}
                          </td>
                        )}
                        <td className="border p-2 text-right">
                          {intervalLabel((item as OintmentsMedicine["entries"][0]).hoursInterval_low, (item as OintmentsMedicine["entries"][0]).hoursInterval_high)}
                        </td>
                        <td className="border p-2 text-right">{(item as OintmentsMedicine["entries"][0]).maxDay}</td>
                      </>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

     {/* Bottom Container */}
      <div className="w-full mt-8">
        {/* Show this section only for admin or owner */}
        {user?.role === 'admin' || user?.role === 'owner' ? (
          <div className="w-full max-w-md mx-auto">
            <button
              onClick={() => navigate('/Settings/medicines')}
              className="w-full bg-emerald-600 text-white p-3 rounded hover:bg-emerald-700 transition-colors"
            >
              ניהול תרופות
            </button>
          </div>
          ) : null}
      </div>
    </main>
  );
};

export default MedicinesPage;
