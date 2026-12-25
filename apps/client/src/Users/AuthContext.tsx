import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { getDoc, getDocs, collection, doc, setDoc, query, where, writeBatch, deleteField } from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { db, auth } from '../firebase';
import { Kid } from '../types';
import { KidManager } from '../services/kidManager';
import { MedicineManager } from '../services/medicineManager';
import { ADMIN_FAMILY_ID, SUPER_ADMIN_EMAIL } from '../constants';

interface UserData {
  username: string;
  role: 'owner' | 'admin' | 'user';
}
export interface User extends UserData {
  familyId: string;
  kidOrder: string[] | undefined;
  email?: string;
  authProvider?: 'google' | 'test';
}
export interface Family {
  id: string;
  name: string;
  ownerId: string; //username of the owner (TBD change to list)
  medicineIds?: string[];
}

interface AuthContextType {
  user: User | null;
  users: User[];
  families: Family[];
  kids: Kid[];
  kidsLoading: boolean;
  setKids: React.Dispatch<React.SetStateAction<Kid[]>>;
  loginWithGoogle: () => Promise<{ success: boolean, message?: string }>;
  logout: () => Promise<void>;
  addUser: (user: Omit<User, 'familyId'> & { familyId?: string, familyName?: string }) => Promise<void>;
  updateUser: (username: string, fields: Partial<Pick<User, 'email' | 'role' | 'familyId'>>) => Promise<void>;
  getUserFamily: (username: string) => Family | undefined;
  getCurrentUserFamily: () => Family | undefined;
  removeUser: (username: string) => Promise<void>;
  setFamilyMedicines: (familyId: string, medicineIds: string[]) => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const toUser = (data: Record<string, any>): User => ({
  username: data.username,
  role: data.role,
  familyId: data.familyId,
  kidOrder: data.kidOrder,
  email: data.email,
  authProvider: data.authProvider
});

const toFamily = (id: string, data: Record<string, any>): Family =>
  ({ id, name: data.name, ownerId: data.ownerId, medicineIds: data.medicineIds });

const accessRef = (email: string) => doc(db, 'user_access', email.toLowerCase());

// The super admin works before any access record exists, so creates them on first login.
const bootstrapSuperAdmin = async (email: string) => {
  const admin = { username: 'admin', role: 'admin' as const, familyId: ADMIN_FAMILY_ID };
  const userRef = doc(db, 'users', 'admin');
  const existing = await getDoc(userRef);
  const batch = writeBatch(db);
  batch.set(userRef, { ...admin, email, authProvider: 'google', ...(existing.exists() ? {} : { kidOrder: [] }) }, { merge: true });
  batch.set(doc(db, 'families', ADMIN_FAMILY_ID), { name: 'Admin Family', ownerId: 'admin' }, { merge: true });
  batch.set(accessRef(email), admin);
  await batch.commit();
  return admin;
};

// Reads only what the security rules allow this account to see.
const loadSession = async (firebaseUser: FirebaseUser) => {
  const email = firebaseUser.email!.toLowerCase();
  const found = await getDoc(accessRef(email));
  const access = found.exists() ? found.data()
    : email === SUPER_ADMIN_EMAIL ? await bootstrapSuperAdmin(email) : null;
  if (!access) return null;

  const isAdmin = access.role === 'admin';
  const [userDocs, familyDocs] = await Promise.all([
    getDocs(isAdmin ? collection(db, 'users')
      : query(collection(db, 'users'), where('familyId', '==', access.familyId))),
    isAdmin ? getDocs(collection(db, 'families')).then(s => s.docs)
      : getDoc(doc(db, 'families', access.familyId)).then(d => d.exists() ? [d] : [])
  ]);
  const users = userDocs.docs.map(d => toUser(d.data()));
  const user = users.find(u => u.username === access.username);
  return user ? { user, users, families: familyDocs.map(d => toFamily(d.id, d.data()!)) } : null;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [initialized, setInitialized] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [kids, setKids] = useState<Kid[]>([]);
  const [kidsLoading, setKidsLoading] = useState(false);

  const applySession = async (firebaseUser: FirebaseUser | null) => {
    const session = firebaseUser?.email ? await loadSession(firebaseUser) : null;
    setUser(session?.user ?? null);
    setUsers(session?.users ?? []);
    setFamilies(session?.families ?? []);
    return session;
  };

  useEffect(() => onAuthStateChanged(auth, firebaseUser => {
    applySession(firebaseUser)
      .catch(error => console.error('Error loading the user session:', error))
      .finally(() => setInitialized(true));
  }), []);

  useEffect(() => {
    if (!initialized) return;
    MedicineManager.initialize(user ? { role: user.role, familyId: user.familyId } : null)
      .then(() => window.dispatchEvent(new Event('medlog:medicines-updated')))
      .catch(error => console.error('Medicine data could not be loaded:', error));
  }, [initialized, user?.username, user?.role, user?.familyId]);

  const getUserFamily = (username: string) => {
    const userRecord = users.find(u => u.username === username);
    if (userRecord) {
      const family = families.find(f => f.id === userRecord.familyId);
      return (family);
    }
    return undefined;
  };

  const getCurrentUserFamily = () => {
    if (user) {
      return families.find(f => f.id === user.familyId);
    }
    return undefined;
  };

  const loginWithGoogle = async (): Promise<{ success: boolean, message?: string }> => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      if (await applySession(result.user)) return { success: true };
      // Signed in to Google but no matching app user
      await signOut(auth);
      return { success: false, message: `החשבון ${result.user.email} אינו רשום. פנה למנהל.` };
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      const messages: Record<string, string> = {
        'auth/popup-blocked': 'הדפדפן חסם את חלון הכניסה. אפשרו חלונות קופצים ונסו שוב.',
        'auth/popup-closed-by-user': 'חלון הכניסה נסגר לפני סיום ההתחברות.',
        'auth/network-request-failed': 'אין חיבור לרשת. נסו שוב.'
      };
      return { success: false, message: messages[error.code] ?? 'כניסה עם Google נכשלה' };
    }
  };

  useEffect(() => {
    if (!user) {
      setKids([]);
      return;
    }
    const fetchKids = async () => {
      setKidsLoading(true);
      try {
        const isAdminFamilyMember = user.role === 'admin';
        let loadedKids: Kid[];
        if (isAdminFamilyMember) {
          loadedKids = await KidManager.loadKids();
        } else {
          loadedKids = await KidManager.loadKidsByFamily(user.familyId);
        }
        const byAgeAscending = (a: Kid, b: Kid) => (a.age ?? Infinity) - (b.age ?? Infinity);
        if (user.kidOrder?.length) {
          loadedKids.sort((a, b) => {
            const indexA = user.kidOrder!.indexOf(a.id);
            const indexB = user.kidOrder!.indexOf(b.id);
            if (indexA === -1 && indexB === -1) return byAgeAscending(a, b);
            if (indexA === -1) return 1;
            if (indexB === -1) return -1;
            return indexA - indexB;
          });
        } else {
          loadedKids.sort(byAgeAscending);
        }
        setKids(loadedKids);
      } catch (error) {
        console.error('Error fetching kids in AuthContext:', error);
      } finally {
        setKidsLoading(false);
      }
    };
    fetchKids();
    window.addEventListener('online', fetchKids);
    return () => window.removeEventListener('online', fetchKids);
  }, [user]);

  const logout = async () => {
    await signOut(auth);
    setUser(null);
  };

  const addUser = async (newUser: Omit<User, 'familyId'> & { familyId?: string, familyName?: string }) => {
    const email = newUser.email?.trim().toLowerCase() || undefined;
    if (!user || !navigator.onLine || (user.role !== 'admin' && user.role !== 'owner') ||
        (newUser.role === 'admin' && user.role !== 'admin') ||
        newUser.username === 'admin' || email === SUPER_ADMIN_EMAIL) {
      throw new Error('אין הרשאה להוסיף משתמש זה');
    }
    if (users.some(u => u.username === newUser.username)) throw new Error('שם משתמש כבר קיים');
    if (email && users.some(u => u.email?.toLowerCase() === email)) throw new Error('האימייל כבר משויך למשתמש אחר');

    // An owner can only add members to their own family
    const familyName = user.role === 'admin' ? newUser.familyName?.trim() : undefined;
    const newFamily: Family | undefined = familyName && !newUser.familyId
      ? { id: Date.now().toString(), name: familyName, ownerId: newUser.username, medicineIds: [] }
      : undefined;
    const familyId = user.role === 'owner' ? user.familyId : newUser.familyId || newFamily?.id;
    if (!familyId) throw new Error('יש לבחור משפחה');

    const userToAdd: User = {
      username: newUser.username,
      role: newUser.role,
      familyId,
      kidOrder: [],
      ...(email ? { email } : {}),
      authProvider: 'google'
    };
    const batch = writeBatch(db);
    if (newFamily) batch.set(doc(db, 'families', newFamily.id), newFamily);
    batch.set(doc(db, 'users', userToAdd.username), userToAdd);
    if (email) batch.set(accessRef(email), { username: userToAdd.username, role: userToAdd.role, familyId });
    try {
      await batch.commit();
    } catch (error) {
      console.error('addUser failed:', error);
      throw new Error('לא ניתן להוסיף: ייתכן ששם המשתמש או האימייל תפוסים');
    }
    setUsers(prev => [...prev, userToAdd]);
    if (newFamily) setFamilies(prev => [...prev, newFamily]);
  };

  const updateUser = async (username: string, fields: Partial<Pick<User, 'email' | 'role' | 'familyId'>>) => {
    const target = users.find(u => u.username === username);
    const email = fields.email === undefined ? undefined : fields.email.trim().toLowerCase();
    if (!user || !navigator.onLine || !target || username === 'admin' ||
        target.email?.toLowerCase() === SUPER_ADMIN_EMAIL || email === SUPER_ADMIN_EMAIL ||
        (user.role !== 'admin' && (user.role !== 'owner' || user.familyId !== target.familyId ||
          fields.familyId && fields.familyId !== user.familyId || fields.role === 'admin'))) {
      throw new Error('אין הרשאה לערוך משתמש זה');
    }
    if (email && users.some(u => u.username !== username && u.email?.toLowerCase() === email)) {
      throw new Error('האימייל כבר משויך למשתמש אחר');
    }
    const oldEmail = target.email?.toLowerCase();
    const updated: User = {
      ...target,
      ...(fields.role ? { role: fields.role } : {}),
      ...(fields.familyId ? { familyId: fields.familyId } : {}),
      email: email === undefined ? target.email : email || undefined
    };
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', username), {
      role: updated.role,
      familyId: updated.familyId,
      ...(email === undefined ? {} : { email: email || deleteField() })
    }, { merge: true });
    if (oldEmail && oldEmail !== updated.email?.toLowerCase()) {
      const old = await getDoc(accessRef(oldEmail));
      if (old.data()?.username === username) batch.delete(accessRef(oldEmail));
    }
    if (updated.email) {
      batch.set(accessRef(updated.email), { username, role: updated.role, familyId: updated.familyId });
    }
    if (fields.role === 'owner') batch.set(doc(db, 'families', updated.familyId), { ownerId: username }, { merge: true });
    try {
      await batch.commit();
    } catch (error) {
      console.error('updateUser failed:', error);
      throw new Error('שמירה נכשלה: ייתכן שהאימייל תפוס');
    }
    setUsers(prev => prev.map(u => u.username === username ? updated : u));
    if (fields.role === 'owner') {
      setFamilies(prev => prev.map(f => f.id === updated.familyId ? { ...f, ownerId: username } : f));
    }
  };

  const removeUser = async (username: string) => {
    const target = users.find(u => u.username === username);
    if (!user || !navigator.onLine || !target || username === 'admin' || target.email?.toLowerCase() === SUPER_ADMIN_EMAIL ||
        username === user.username ||
        (user.role !== 'admin' && (user.role !== 'owner' || user.familyId !== target.familyId))) {
      throw new Error('אין הרשאה למחוק משתמש זה');
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', username));
    if (target.email) {
      const access = await getDoc(accessRef(target.email));
      if (access.data()?.username === username) batch.delete(accessRef(target.email));
    }
    await batch.commit();
    setUsers(prev => prev.filter(u => u.username !== username));
  };

  const setFamilyMedicines = async (familyId: string, medicineIds: string[]) => {
    if (!user || (user.role !== 'admin' && (user.role !== 'owner' || user.familyId !== familyId))) {
      throw new Error('אין הרשאה לעדכן תרופות משפחה');
    }
    await setDoc(doc(db, 'families', familyId), { medicineIds }, { merge: true });
    setFamilies(prev => prev.map(f => f.id === familyId ? { ...f, medicineIds } : f));
  };

  if (!initialized) {
    return <div className="min-h-screen flex items-center justify-center bg-emerald-50 text-emerald-800 font-bold" role="status">
      טוענים את המרחב המשפחתי...
    </div>;
  }
  // console.log ('auth ', {user, users, families})
  return (
    <AuthContext.Provider value={{
      user, users, families, kids, kidsLoading, setKids,
      loginWithGoogle, logout, addUser, updateUser, getUserFamily, getCurrentUserFamily, removeUser, setFamilyMedicines,
      setUser
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
