import { useEffect, useState } from 'react';
import { useAuth } from '../Users/AuthContext';
import { BabysitterAssignment, Kid, LogEntry, TaskEntry } from '../types';
import { getBabysitterAssignments, isAssignmentActive, logBabysitterActivity } from '../services/babysitterManager';
import { getDocument, updateTask } from '../services/firestoreService';
import { MedicineManager } from '../services/medicineManager';
import { MedicineDialog } from '../components/MedicineDialog';
import { timeAndDateFormatter } from '../services/uiUtils';
import { calculateAge, formatAge } from '../services/kidManager';

export const MyKidsPage = () => {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<BabysitterAssignment[]>([]);
  const [kids, setKids] = useState<Kid[]>([]);
  const [tasks, setTasks] = useState<TaskEntry[]>([]);
  const [selected, setSelected] = useState<BabysitterAssignment | null>(null);
  const [medicineOpen, setMedicineOpen] = useState(false);
  const [familyFilter, setFamilyFilter] = useState('');
  const [logData, setLogData] = useState<LogEntry[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    if (!user?.email) return;
    const a = await getBabysitterAssignments(user.email);
    // Only the documents that were shared are readable, so fetch them one by one.
    const fetchAll = async <T,>(name: string, ids: string[]) =>
      (await Promise.all([...new Set(ids)].map(id => getDocument<T>(name, id).catch(() => undefined))))
        .filter(Boolean) as T[];
    const [k, t] = await Promise.all([
      fetchAll<Kid>('kids', a.map(item => item.kidId)),
      fetchAll<TaskEntry>('tasks', a.flatMap(item => item.allowedTaskIds))
    ]);
    MedicineManager.include(a.flatMap(item => item.privateMedicines ?? []));
    setAssignments(a); setKids(k); setTasks(t);
    if (selected && !a.some(item => item.id === selected.id)) {
      setSelected(null); setMedicineOpen(false);
    }
  };

  useEffect(() => {
    refresh().catch(e => setError(String(e)));
    const timer = setInterval(() => refresh().catch(console.error), 60_000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [user?.email]);

  const verifyAssignment = async (a: BabysitterAssignment) => {
    if (!navigator.onLine) throw new Error('פעולות שמרטפות דורשות חיבור לרשת');
    const current = (await getBabysitterAssignments(user?.email ?? '')).find(item => item.id === a.id);
    if (!current || !isAssignmentActive(current)) {
      setSelected(null);
      throw new Error('השיוך אינו פעיל עוד');
    }
    return current;
  };

  const toggleTake = async (a: BabysitterAssignment, task: TaskEntry, takeIndex: number) => {
    setBusy(true); setError('');
    try {
      const current = await verifyAssignment(a);
      if (!current.allowedTaskIds.includes(task.id) || task.familyId !== current.familyId ||
          task.taskUser !== current.kidName) throw new Error('המשימה אינה מורשית');
      const start = new Date(timeAndDateFormatter.formatDateForCalc(task.taskStartDate));
      const end = new Date(start);
      end.setDate(start.getDate() + task.taskDays - 1);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (today < start || today > end || takeIndex < 0 || takeIndex >= task.timesPerDay) {
        throw new Error('המשימה אינה בתוקף');
      }
      const now = new Date();
      const date = timeAndDateFormatter.toDateKey(now);
      const history = [...(task.takesHistory ?? [])];
      const dayIndex = history.findIndex(item => item.date === date);
      const takes = dayIndex < 0 ? Array(task.timesPerDay).fill(false) : [...history[dayIndex].takes];
      takes[takeIndex] = !takes[takeIndex];
      if (dayIndex < 0) history.push({ date, takes });
      else history[dayIndex] = { date, takes };
      await updateTask(task.id, { takesHistory: history });
      await logBabysitterActivity(a, takes[takeIndex] ? 'task_checked' : 'task_unchecked',
        user!.username, `${task.taskLabel} · נטילה ${takeIndex + 1}`);
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, takesHistory: history } : t));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  if (!user?.email) return <main className="p-6">כדי להשתמש בשמרטפות יש להתחבר עם חשבון Google רשום.</main>;
  const selectedKid = kids.find(k => k.id === selected?.kidId);
  const selectedAge = selectedKid?.birthDate ? calculateAge(selectedKid.birthDate) : selectedKid?.age;
  const assignedTasks = tasks.filter(t => selected?.allowedTaskIds.includes(t.id) &&
    t.familyId === selected.familyId && t.taskUser === selected.kidName);

  return <main className="flex-1 overflow-y-auto p-5 space-y-5">
    <div className="page-heading">
      <span className="eyebrow">שמרטפות</span>
      <h1>הילדים שאיתי</h1>
      <p>רק הילדים והפעולות שהמשפחות שיתפו איתך.</p>
    </div>
    {error && <p className="p-3 rounded-xl bg-rose-50 text-rose-800" role="alert">{error}</p>}
    <label className="block text-sm">סינון לפי משפחה
      <select value={familyFilter} onChange={e => setFamilyFilter(e.target.value)} className="mt-1 w-full rounded-xl border p-3">
        <option value="">כל המשפחות</option>
        {[...new Set(assignments.map(a => a.familyName))].map(name =>
          <option key={name} value={name}>{name}</option>)}
      </select>
    </label>
    <div className="grid gap-3 sm:grid-cols-2">
      {assignments.filter(a => !familyFilter || a.familyName === familyFilter).map(a =>
        <button key={a.id} type="button" onClick={() => { setSelected(a); setError(''); }}
          className="surface-card text-right hover:border-emerald-500">
          <span className="text-xs text-emerald-700">{a.familyName}</span>
          <h2 className="text-xl font-bold">{a.kidName}</h2>
          <span className="text-sm text-slate-500">פתיחת פעולות טיפול ←</span>
        </button>)}
    </div>
    {assignments.length === 0 && <p className="surface-card text-slate-600">אין כרגע ילדים משויכים.</p>}
    {selected && <div className="surface-card space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-bold text-xl">{selected.kidName}</h2>
        <button onClick={() => setSelected(null)} aria-label="סגור">×</button>
      </div>
      <p className="text-sm text-slate-600">גיל: {selectedAge === undefined ? '—' : formatAge(selectedAge)} · משקל: {selectedKid?.weight ?? '—'} ק״ג</p>
      <p className="text-sm">תרופות: {selected.allowedMedicines.map(id =>
        MedicineManager.getMedicineGroups().find(g => g.data[0].id === id)?.name ?? id).join(', ') || 'לא הוגדרו'}</p>
      <h3 className="font-semibold">נטילות להיום</h3>
      {assignedTasks.map(task => {
        const now = new Date();
        const date = timeAndDateFormatter.toDateKey(now);
        const recorded = task.takesHistory?.find(day => day.date === date)?.takes ?? [];
        return <div key={task.id} className="rounded-xl bg-emerald-50 p-3">
          <p className="font-semibold mb-2">{task.taskLabel} · {task.medicine}</p>
          <div className="flex flex-wrap gap-2">{Array.from({ length: task.timesPerDay }, (_, index) =>
            <button type="button" key={index} disabled={busy}
              onClick={() => toggleTake(selected, task, index)}
              className={`rounded-lg border px-3 py-2 text-sm disabled:opacity-50 ${
                recorded[index] ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-800'
              }`}>נטילה {index + 1} {recorded[index] ? '✓' : ''}</button>)}</div>
        </div>;
      })}
      <button type="button" onClick={() => setMedicineOpen(true)} disabled={!selected.allowedMedicines.length}
        className="bg-emerald-600 text-white rounded-xl px-5 py-3 disabled:opacity-50">תיעוד מתן תרופה / חום</button>
      <MedicineDialog isOpen={medicineOpen} onClose={() => setMedicineOpen(false)}
        kidName={selected.kidName} kidId={selected.kidId} kidWeight={selectedKid?.weight} kidAge={selectedAge}
        logData={logData} setLogData={setLogData}
        allowedMedicines={selected.allowedMedicines} performedByRole="babysitter" familyId={selected.familyId}
        beforeSave={async medicineName => {
          const current = await verifyAssignment(selected);
          const med = MedicineManager.findMedicineByName(medicineName);
          if (medicineName && (!med || !current.allowedMedicines.includes(med.id))) {
            throw new Error('התרופה אינה מורשית');
          }
        }}
        onSaved={async entry => {
          await logBabysitterActivity(selected, 'medicine_given', user.username, entry.selectedMedicine);
        }}
      />
    </div>}
  </main>;
};
