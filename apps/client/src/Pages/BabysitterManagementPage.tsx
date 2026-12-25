import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../Users/AuthContext';
import { BabysitterActivity, BabysitterAssignment, TaskEntry } from '../types';
import { MedicineManager } from '../services/medicineManager';
import { canUseMedicine } from '../services/medicineAccess';
import { TaskManager } from '../services/TaskManager';
import {
  assignBabysitter, expireStaleAssignments, getFamilyActivity, getFamilyAssignments, getPreset,
  isAssignmentActive, revokeAssignment, updateAssignment
} from '../services/babysitterManager';
import { getDocument } from '../services/firestoreService';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

const activityLabels: Record<BabysitterActivity['type'], string> = {
  assigned: 'נוצר שיוך',
  unassigned: 'השיוך בוטל',
  expired: 'פג תוקף',
  config_updated: 'ההרשאות עודכנו',
  medicine_given: 'תועדה תרופה',
  task_checked: 'סומנה נטילה',
  task_unchecked: 'בוטל סימון נטילה'
};

export const BabysitterManagementPage = () => {
  const { user, users, kids, getCurrentUserFamily } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [assignments, setAssignments] = useState<BabysitterAssignment[]>([]);
  const [activity, setActivity] = useState<BabysitterActivity[]>([]);
  const [tasks, setTasks] = useState<TaskEntry[]>([]);
  const [email, setEmail] = useState('');
  const [kidIds, setKidIds] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<Record<string, { medicines: string[]; tasks: string[] }>>({});
  const [expires, setExpires] = useState('');
  const [editing, setEditing] = useState<BabysitterAssignment | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const family = getCurrentUserFamily();
  const medicines = MedicineManager.getMedicineGroups().map(g => g.data[0]).filter(m =>
    user && canUseMedicine(m, user.familyId, family?.medicineIds));
  const [babysitter, setBabysitter] = useState<{ username: string }>();
  useEffect(() => {
    setBabysitter(undefined);
    const address = email.trim().toLowerCase();
    if (!/^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/.test(address)) return;
    let cancelled = false;
    getDocument<{ username: string }>('user_access', address)
      .then(found => { if (!cancelled) setBabysitter(found); })
      .catch(console.error);
    return () => { cancelled = true; };
  }, [email]);
  const privateMedicines = (ids: string[]) =>
    medicines.filter(m => m.visibility === 'private' && ids.includes(m.id));

  const refresh = async () => {
    if (!user) return;
    const [nextAssignments, nextActivity, nextTasks] = await Promise.all([
      getFamilyAssignments(user.familyId), getFamilyActivity(user.familyId),
      TaskManager.loadTasksByFamily(user.familyId)
    ]);
    await expireStaleAssignments(nextAssignments);
    setAssignments(nextAssignments);
    setActivity(nextActivity);
    setTasks(nextTasks);
  };

  useEffect(() => { if (user && isOnline) refresh().catch(console.error); }, [user?.familyId, isOnline]);
  useEffect(() => {
    if (!babysitter || editing) return;
    let cancelled = false;
    Promise.all(kidIds.map(async kidId => ({ kidId, preset: await getPreset(user!.familyId, kidId, email.trim()) })))
      .then(items => {
        if (!cancelled) setPermissions(prev => {
          const next = { ...prev };
          items.forEach(({ kidId, preset }) => {
            if (preset && !next[kidId]) next[kidId] = {
              medicines: preset.allowedMedicines, tasks: preset.allowedTaskIds
            };
          });
          return next;
        });
      }).catch(console.error);
    return () => { cancelled = true; };
  }, [babysitter, kidIds.join(','), editing]);

  const toggle = (kidId: string, field: 'medicines' | 'tasks', id: string) => {
    setPermissions(prev => {
      const current = prev[kidId] ?? { medicines: [], tasks: [] };
      return { ...prev, [kidId]: {
        ...current,
        [field]: current[field].includes(id) ? current[field].filter(v => v !== id) : [...current[field], id]
      } };
    });
  };

  const reset = () => {
    setEmail(''); setKidIds([]); setPermissions({}); setExpires(''); setEditing(null); setError('');
  };

  const edit = (a: BabysitterAssignment) => {
    setEditing(a); setEmail(a.babysitterEmail); setKidIds([a.kidId]);
    setPermissions({ [a.kidId]: { medicines: a.allowedMedicines, tasks: a.allowedTaskIds } });
    setExpires(a.expiresAt?.slice(0, 10) ?? ''); setError('');
  };

  const save = async () => {
    if (!user || !family || !isOnline) return;
    if (!editing && (!babysitter || kidIds.length === 0)) {
      setError('יש לבחור משתמש רשום ולפחות ילד אחד'); return;
    }
    setBusy(true); setError('');
    try {
      const expiresAt = expires ? new Date(`${expires}T23:59:59`).toISOString() : undefined;
      if (editing) {
        await updateAssignment(editing, {
          allowedMedicines: permissions[editing.kidId]?.medicines ?? [],
          allowedTaskIds: permissions[editing.kidId]?.tasks ?? [],
          expiresAt,
          privateMedicines: privateMedicines(permissions[editing.kidId]?.medicines ?? [])
        }, user.username);
      } else {
        for (const kidId of kidIds) {
          const kid = kids.find(k => k.id === kidId);
          if (!kid || assignments.some(a => a.kidId === kidId &&
            a.babysitterEmail.toLowerCase() === email.toLowerCase() && isAssignmentActive(a))) continue;
          await assignBabysitter({
            id: crypto.randomUUID(),
            babysitterEmail: email.trim().toLowerCase(),
            babysitterUsername: babysitter!.username,
            kidId, kidName: kid.name, familyId: user.familyId, familyName: family.name,
            createdByOwner: user.username, allowedMedicines: permissions[kidId]?.medicines ?? [],
            allowedTaskIds: permissions[kidId]?.tasks ?? [],
            privateMedicines: privateMedicines(permissions[kidId]?.medicines ?? []),
            assignedAt: new Date().toISOString(), expiresAt, status: 'active'
          });
        }
      }
      await refresh(); reset();
    } catch (e) { setError(e instanceof Error ? e.message : 'לא ניתן לשמור את השיוך'); }
    finally { setBusy(false); }
  };

  if (!user || user.role !== 'owner') return <main className="p-6">אין הרשאה</main>;

  return <main className="flex-1 overflow-y-auto p-5 space-y-6">
    <div className="page-heading">
      <span className="eyebrow">ניהול המשפחה</span>
      <h1>שמרטפות, בראש שקט</h1>
      <p>בחרו למי מותר לטפל בכל ילד, ובאילו תרופות ומשימות.</p>
    </div>
    <section className="surface-card space-y-4">
      <h2 className="text-lg font-bold">{editing ? `עריכת השיוך של ${editing.kidName}` : 'שיוך שמרטף חדש'}</h2>
      <label className="block text-sm">כתובת מייל של משתמש רשום
        <input type="email" value={email} disabled={!!editing || !isOnline} onChange={e => {
          setEmail(e.target.value); setPermissions({});
        }} list="babysitter-users" className="mt-1 w-full p-3 border rounded-xl" placeholder="name@example.com" />
      </label>
      <datalist id="babysitter-users">{users.filter(u => u.email && u.familyId === user.familyId && u.username !== user.username)
        .map(u => <option key={u.username} value={u.email} />)}</datalist>
      {email && !babysitter && <p className="text-amber-700 text-sm">המשתמש לא נמצא. <Link to="/register" className="underline">אפשר להירשם כאן</Link></p>}
      {!editing && <div>
        <p className="text-sm font-medium mb-2">ילדים</p>
        <div className="flex flex-wrap gap-2">{kids.filter(k => k.familyId === user.familyId).map(k =>
          <label key={k.id} className="flex items-center gap-2 bg-emerald-50 rounded-xl p-3">
            <input type="checkbox" checked={kidIds.includes(k.id)} onChange={e =>
              setKidIds(prev => e.target.checked ? [...prev, k.id] : prev.filter(id => id !== k.id))} />{k.name}
          </label>)}</div>
      </div>}
      <label className="block text-sm">תוקף (אופציונלי)
        <input type="date" min={new Date().toISOString().slice(0, 10)} value={expires}
          onChange={e => setExpires(e.target.value)} className="mt-1 w-full p-3 border rounded-xl" />
      </label>
      {kidIds.map(kidId => {
        const kid = kids.find(k => k.id === kidId);
        return <div key={kidId} className="rounded-xl border border-emerald-100 p-4 space-y-3">
          <h3 className="font-semibold">{kid?.name}</h3>
          <div><p className="text-sm font-medium">תרופות מותרות</p>
            <div className="flex flex-wrap gap-2 mt-2">{medicines.map(m =>
              <label key={m.id} className="text-sm flex gap-2 items-center">
                <input type="checkbox" checked={permissions[kidId]?.medicines.includes(m.id) ?? false}
                  onChange={() => toggle(kidId, 'medicines', m.id)} />{m.hebName}
              </label>)}</div></div>
          <div><p className="text-sm font-medium">משימות מותרות</p>
            <div className="flex flex-wrap gap-2 mt-2">{tasks.filter(t => t.taskUser === kid?.name).map(t =>
              <label key={t.id} className="text-sm flex gap-2 items-center">
                <input type="checkbox" checked={permissions[kidId]?.tasks.includes(t.id) ?? false}
                  onChange={() => toggle(kidId, 'tasks', t.id)} />{t.taskLabel}
              </label>)}</div></div>
        </div>;
      })}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="flex gap-3">
        <button type="button" disabled={busy || !isOnline} onClick={save}
          className="bg-emerald-600 text-white rounded-xl px-5 py-2 disabled:opacity-50">שמור שיוך</button>
        {editing && <button type="button" onClick={reset} className="rounded-xl px-5 py-2 bg-slate-100">ביטול</button>}
      </div>
    </section>
    <section className="surface-card">
      <h2 className="font-bold text-lg mb-3">שיוכים</h2>
      {assignments.length === 0 && <p className="text-slate-500">עדיין אין שיוכים.</p>}
      {assignments.map(a => <div key={a.id} className="border-t py-3 flex justify-between gap-3 items-center">
        <div><p className="font-semibold">{a.kidName} · {a.babysitterEmail}</p>
          <p className="text-xs text-slate-500">{isAssignmentActive(a) ? 'פעיל' : a.status === 'active' ? 'פג תוקף' : 'בוטל'}
            {' · '}{a.expiresAt ? new Date(a.expiresAt).toLocaleDateString('he-IL') : 'ללא הגבלת זמן'}</p></div>
        {isAssignmentActive(a) && <div className="flex gap-2">
          <button disabled={!isOnline} onClick={() => edit(a)} className="text-emerald-700">ערוך</button>
          <button disabled={!isOnline} onClick={async () => {
            if (!window.confirm(`לבטל את השיוך של ${a.kidName} ל-${a.babysitterEmail}?`)) return;
            try { await revokeAssignment(a, user.username); await refresh(); }
            catch (e) { setError(String(e)); }
          }} className="text-rose-700">בטל</button>
        </div>}
      </div>)}
    </section>
    <section className="surface-card">
      <button type="button" onClick={() => setShowHistory(!showHistory)} className="font-bold">
        יומן פעילות {showHistory ? '−' : '+'}
      </button>
      {showHistory && activity.map(a => <div key={a.id} className="border-t py-2 text-sm">
        {new Date(a.timestamp).toLocaleString('he-IL')} · {a.kidName} · {a.performedBy} · {activityLabels[a.type] ?? a.type} {a.details}
      </div>)}
    </section>
  </main>;
};
