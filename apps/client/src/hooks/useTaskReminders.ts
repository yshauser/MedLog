import { useEffect } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { shouldRemind } from '../services/taskReminders';
import { TaskEntry } from '../types';

// Some mobile browsers throw on `new Notification` and only allow service worker notifications.
const notify = async (title: string, body: string) => {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(title, { body });
    else new Notification(title, { body });
  } catch (error) {
    console.warn('Notification could not be shown:', error);
  }
};

// Reminds about the family's scheduled tasks while the app is open, on any screen.
export function useTaskReminders(familyId: string | undefined) {
  useEffect(() => {
    if (!familyId) return;
    let tasks: TaskEntry[] = [];
    const unsubscribe = onSnapshot(
      query(collection(db, 'tasks'), where('familyId', '==', familyId)),
      snapshot => { tasks = snapshot.docs.map(d => ({ id: d.id, ...d.data() }) as TaskEntry); },
      error => console.error('Task reminders are unavailable:', error)
    );
    const timer = setInterval(() => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const now = new Date();
      tasks.filter(task => shouldRemind(task, now)).forEach(task => {
        const key = `medlog:reminder:${task.id}:${now.toDateString()}`;
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
        void notify(`זמן לטיפול של ${task.taskUser}`, `${task.taskLabel} · ${task.medicine}`);
      });
    }, 30_000);
    return () => { clearInterval(timer); unsubscribe(); };
  }, [familyId]);
}
