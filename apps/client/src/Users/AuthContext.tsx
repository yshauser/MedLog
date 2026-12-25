import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { getDocs, collection, doc, setDoc, deleteDoc, query, where } from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import { Kid } from '../types';
import { KidManager } from '../services/kidManager';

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
  login: (username: string) => { success: boolean, message?: string };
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

const AUTH_ADMIN_FAMILY_ID = 'admin-family';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [initialized, setInitialized] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [kids, setKids] = useState<Kid[]>([]);
  const [kidsLoading, setKidsLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load families from Firestore
        const familiesSnapshot = await getDocs(collection(db, 'families'));
        const familiesData: Family[] = familiesSnapshot.docs.map(doc => ({
          id: doc.id,
          name: doc.data().name,
          ownerId: doc.data().ownerId,
          medicineIds: doc.data().medicineIds as string[] | undefined
        }));

        // Load users from Firestore
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const usersData: User[] = usersSnapshot.docs.map(doc => ({
          username: doc.data().username,
          role: doc.data().role,
          familyId: doc.data().familyId,
          kidOrder: doc.data().kidOrder as string[] | undefined,
          email: doc.data().email as string | undefined,
          authProvider: doc.data().authProvider as 'google' | 'test' | undefined
        }));

        // Check if "Admin Family" exists
        let adminFamilyId = '';
        const adminFamily = familiesData.find(f => f.name === "Admin Family");
        if (!adminFamily) {
          // Keep bootstrap in memory until the admin is authenticated.
          adminFamilyId = 'admin-family'; // Fixed ID for default family
          familiesData.push({ id: adminFamilyId, name: "Admin Family", ownerId: 'admin' });
        } else {
          adminFamilyId = adminFamily.id;
        }

        // Check if "admin" user exists
        const adminUser = usersData.find(u => u.username === 'admin');
        if (!adminUser) {
          // Create "admin" user if it doesn't exist (requires auth — will be retried on first Google login)
          // No-op here: admin doc will be created on first authenticated write
        }

        setFamilies(familiesData);
        setUsers(usersData);

        setInitialized(true);
      } catch (error) {
        console.error('Error loading data from Firestore:', error);
        if (!navigator.onLine) {
          try {
            const cached = JSON.parse(localStorage.getItem('medlog:families') || '[]');
            setFamilies(Array.isArray(cached) ? cached : []);
          } catch { setFamilies([]); }
        } else setFamilies([]);
        setUsers([]);
        setInitialized(true);
      }
    };

    loadData();
  }, []);

  // Ref to hold the latest usersData for use inside onAuthStateChanged closure
  const [loadedUsersRef, setLoadedUsersRef] = React.useState<User[]>([]);

  useEffect(() => {
    setLoadedUsersRef(users);
  }, [users]);

  useEffect(() => {
    // Restore test user session from localStorage (Google users are handled by onAuthStateChanged)
    const lastUser = localStorage.getItem('lastUser');
    if (lastUser && import.meta.env.VITE_APP_ENV === 'development') {
      try {
        const storedUser = JSON.parse(lastUser);
        if (storedUser.authProvider !== 'google' && storedUser.username !== 'admin') {
          const userStillExists = users.some(u => u.username === storedUser.username);
          if (userStillExists) {
            const freshUserData = users.find(u => u.username === storedUser.username);
            setUser(freshUserData || null);
          } else {
            localStorage.removeItem('lastUser');
          }
        }
      } catch (error) {
        console.error('Error parsing stored user:', error);
        localStorage.removeItem('lastUser');
      }
    }
  // Only run once after users are first loaded
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialized]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser?.email) {
        // Look up by email in current users list
        let matched = loadedUsersRef.find(u => u.email?.toLowerCase() === firebaseUser.email?.toLowerCase());
        if (!matched && !navigator.onLine) {
          try {
            const cached = JSON.parse(localStorage.getItem('googleProfile') || 'null');
            if (cached?.uid === firebaseUser.uid &&
                cached?.user?.email?.toLowerCase() === firebaseUser.email.toLowerCase()) {
              matched = cached.user as User;
            }
          } catch { /* Invalid local cache is ignored. */ }
        }
        if (matched) {
          setUser(matched);
          localStorage.setItem('googleProfile', JSON.stringify({ uid: firebaseUser.uid, user: matched }));
        }
        // If not matched yet, onAuthStateChanged may fire before loadData finishes;
        // the initialized effect above will handle it on re-load.
      }
    });
    return () => unsubscribe();
  }, [loadedUsersRef]);

  useEffect(() => {
    if (user) {
      // Only persist test users to localStorage; Google users are restored via onAuthStateChanged
      if (user.authProvider !== 'google' && import.meta.env.VITE_APP_ENV === 'development') {
        localStorage.setItem('lastUser', JSON.stringify(user));
      }
    } else {
      localStorage.removeItem('lastUser');
    }
  }, [user]);

  useEffect(() => {
    if (user && families.length && navigator.onLine) {
      localStorage.setItem('medlog:families', JSON.stringify(families));
    }
  }, [families, user?.username]);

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

  const login = (username: string): { success: boolean, message?: string } => {
    if (import.meta.env.VITE_APP_ENV !== 'development' || !navigator.onLine) {
      return { success: false, message: 'כניסת בדיקה זמינה רק בפיתוח ובמצב מקוון' };
    }
    // Find user by username (test users only — Google users use loginWithGoogle)
    const foundUser = users.find(u => u.username === username);

    if (foundUser && foundUser.authProvider !== 'google' && foundUser.username !== 'admin' && foundUser.email !== 'yshauser@gmail.com') {
      setUser(foundUser);
      return { success: true };
    }

    return {
      success: false,
      message: 'משתמש לא נמצא'
    };
  };

  const loginWithGoogle = async (): Promise<{ success: boolean, message?: string }> => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const email = result.user.email;

      // Try to match by email in current users list
      let matched = users.find(u => u.email?.toLowerCase() === email?.toLowerCase());

      // If admin has no email yet, patch it now (we are authenticated)
      if (!matched) {
        const adminCandidate = users.find(u => u.username === 'admin' && !u.email);
        if (email?.toLowerCase() === 'yshauser@gmail.com') {
          const adminUserRef = doc(db, 'users', 'admin');
          const patched: User = adminCandidate
            ? { ...adminCandidate, role: 'admin', email: 'yshauser@gmail.com', authProvider: 'google' }
            : { username: 'admin', role: 'admin', familyId: AUTH_ADMIN_FAMILY_ID, kidOrder: [], email: 'yshauser@gmail.com', authProvider: 'google' };
          await setDoc(adminUserRef, patched, { merge: true });
          await setDoc(doc(db, 'families', AUTH_ADMIN_FAMILY_ID),
            { name: 'Admin Family', ownerId: 'admin' }, { merge: true });
          setUsers(prev => [...prev.filter(u => u.username !== 'admin'), patched]);
          matched = patched;
        }
      }

      if (matched) {
        setUser(matched);
        localStorage.setItem('googleProfile', JSON.stringify({ uid: result.user.uid, user: matched }));
        return { success: true };
      }
      // Signed in to Google but no matching app user
      await signOut(auth);
      return { success: false, message: `החשבון ${email} אינו רשום. פנה למנהל.` };
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      return { success: false, message: error.message || 'כניסה עם Google נכשלה' };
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
    if (user?.authProvider === 'google') {
      try { await signOut(auth); } catch (e) { console.error('signOut error', e); }
    }
    localStorage.removeItem('googleProfile');
    setUser(null);
  };

  const addUser = async (newUser: Omit<User, 'familyId'> & { familyId?: string, familyName?: string }) => {
    if (!user || !navigator.onLine || (user.role !== 'admin' && user.role !== 'owner') ||
        (newUser.role === 'admin' && user.role !== 'admin') ||
        newUser.username === 'admin' || newUser.email?.toLowerCase() === 'yshauser@gmail.com') {
      throw new Error('אין הרשאה להוסיף משתמש זה');
    }
    console.log('Auth addUser start', { newUser });
    // Prevent duplicate usernames
    if (users.some(u => u.username === newUser.username)) {
      return;
    };

    let familyId = newUser.familyId;
    let updatedFamilies = [...families];
    console.log('Auth addUser family data', { familyId, updatedFamilies })

    // If current user is owner, associate new user with owner's family
    if (user?.role === 'owner') {
      familyId = user.familyId;
      console.log('user is owner - set family id same as of the user');
    }
    // If admin is creating a user and specified a new family name
    else if (user?.role === 'admin' && newUser.familyName && !familyId) {
      console.log('admin adds user');
      const newFamilyId = Date.now().toString();
      const newFamily: Family = {
        id: newFamilyId,
        name: newUser.familyName,
        ownerId: newUser.username,
        medicineIds: []
      };
      
      // Add family to Firestore
      const familyRef = doc(db, 'families', newFamilyId);
      await setDoc(familyRef, newFamily);

      updatedFamilies = [...families, newFamily];
      console.log('admin creates family', { newFamily, updatedFamilies });
      setFamilies(updatedFamilies);
      familyId = newFamilyId;
    }

    if (familyId) {
      const userToAdd: User = {
        username: newUser.username,
        role: newUser.role,
        familyId: familyId,
        kidOrder: [],
        email: newUser.email,
        authProvider: newUser.email ? 'google' : 'test'
      };

      // If this user is an owner and we're creating a new family, update the family's ownerId
      if (newUser.role === 'owner' && newUser.familyName) {
        updatedFamilies = updatedFamilies.map(f => {
          if (f.id === familyId) {
            return { ...f, ownerId: newUser.username };
          }
          return f;
        });
        console.log('owner creates family', { updatedFamilies });
        setFamilies(updatedFamilies);
      }

      // Add user to Firestore
      const userRef = doc(db, 'users', newUser.username);
      await setDoc(userRef, userToAdd);

      // Update local state
      setUsers([...users, userToAdd]);
      setFamilies(updatedFamilies);
      console.log('auth addUser end', { families, updatedFamilies, users });
    }
  };

  const updateUser = async (username: string, fields: Partial<Pick<User, 'email' | 'role' | 'familyId'>>) => {
    const target = users.find(u => u.username === username);
    if (!user || !navigator.onLine || !target || username === 'admin' ||
        target.email?.toLowerCase() === 'yshauser@gmail.com' ||
        (user.role !== 'admin' && (user.role !== 'owner' || user.familyId !== target.familyId ||
          fields.familyId && fields.familyId !== user.familyId || fields.role === 'admin')) ||
        fields.email?.toLowerCase() === 'yshauser@gmail.com') {
      throw new Error('אין הרשאה לערוך משתמש זה');
    }
    const userRef = doc(db, 'users', username);
    const updateData: Record<string, any> = {};
    if (fields.email !== undefined) {
      updateData.email = fields.email;
      updateData.authProvider = fields.email ? 'google' : 'test';
    }
    if (fields.role !== undefined) updateData.role = fields.role;
    if (fields.familyId !== undefined) updateData.familyId = fields.familyId;

    await setDoc(userRef, updateData, { merge: true });

    // If role changed to owner, update family.ownerId
    if (fields.role === 'owner' && fields.familyId) {
      const familyRef = doc(db, 'families', fields.familyId);
      await setDoc(familyRef, { ownerId: username }, { merge: true });
      setFamilies(prev => prev.map(f => f.id === fields.familyId ? { ...f, ownerId: username } : f));
    }

    setUsers(prev => prev.map(u => {
      if (u.username !== username) return u;
      const updated = { ...u, ...fields };
      if (fields.email !== undefined) {
        updated.authProvider = fields.email ? 'google' : 'test';
      }
      return updated;
    }));
  };

  const removeUser = async (username: string) => {
    const target = users.find(u => u.username === username);
    if (!user || !navigator.onLine || !target || username === 'admin' || target.email?.toLowerCase() === 'yshauser@gmail.com' ||
        username === user.username ||
        (user.role !== 'admin' && (user.role !== 'owner' || user.familyId !== target.familyId))) {
      throw new Error('אין הרשאה למחוק משתמש זה');
    }
    try {
      // Delete user from Firestore
      const userRef = doc(db, 'users', username);
      await deleteDoc(userRef);

      // Update local state
      const updatedUsers = users.filter(u => u.username !== username);
      setUsers(updatedUsers);
    } catch (error) {
      console.error('Error removing user:', error);
      throw error;
    }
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
      login, loginWithGoogle, logout, addUser, updateUser, getUserFamily, getCurrentUserFamily, removeUser, setFamilyMedicines,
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
