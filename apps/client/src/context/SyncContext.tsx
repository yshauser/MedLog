import React, { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { LogManager } from '../services/logManager';
import { addKid, updateKid } from '../services/firestoreService';
import { LogEntry, Kid } from '../types';
import { useAuth } from '../Users/AuthContext';

type Operation = 'add' | 'update';

interface PendingLogItem {
  collection: 'logs';
  operation: 'add';
  entry: LogEntry;
}

interface PendingKidItem {
  collection: 'kids';
  operation: Operation;
  entry: Kid;
}

type PendingItem = PendingLogItem | PendingKidItem;

interface SyncContextType {
  addPending: (collection: 'logs', operation: 'add', entry: LogEntry) => void;
  addPendingKid: (operation: Operation, entry: Kid) => void;
  pendingCount: number;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

export const SyncProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [pendingQueue, setPendingQueue] = useState<PendingItem[]>([]);
  const [readyUsername, setReadyUsername] = useState('');
  const pendingRef = useRef<PendingItem[]>(pendingQueue);
  const ownerRef = useRef('');
  const flushingRef = useRef(false);

  useEffect(() => { pendingRef.current = pendingQueue; }, [pendingQueue]);
  useEffect(() => {
    ownerRef.current = user?.username ?? '';
    setReadyUsername('');
    if (!user) { setPendingQueue([]); return; }
    try {
      const restored = JSON.parse(localStorage.getItem(`medlog:pending:${user.username}`) || '[]');
      setPendingQueue(Array.isArray(restored) ? restored : []);
    } catch {
      setPendingQueue([]);
    }
    setReadyUsername(user.username);
  }, [user?.username]);

  useEffect(() => {
    if (user?.username && readyUsername === user.username && ownerRef.current === user.username) {
      localStorage.setItem(`medlog:pending:${user.username}`, JSON.stringify(pendingQueue));
    }
  }, [pendingQueue, user?.username, readyUsername]);

  const addPending = (collection: 'logs', operation: 'add', entry: LogEntry) => {
    setPendingQueue(prev => [...prev, { collection, operation, entry }]);
  };

  const addPendingKid = (operation: Operation, entry: Kid) => {
    setPendingQueue(prev => [...prev, { collection: 'kids', operation, entry }]);
  };

  const flushPending = async () => {
    if (flushingRef.current || !navigator.onLine || !user) return;
    const queue = pendingRef.current;
    if (queue.length === 0) return;
    flushingRef.current = true;
    const username = user.username;
    try {
      for (const item of queue) {
        if (ownerRef.current !== username) break;
        try {
          if (item.collection === 'logs') await LogManager.addLog(item.entry);
          else if (item.operation === 'add') await addKid(item.entry);
          else await updateKid(item.entry.id, item.entry);
          setPendingQueue(prev => prev.filter(q => q !== item));
          pendingRef.current = pendingRef.current.filter(q => q !== item);
        } catch (error) {
          console.error('Offline sync failed; item retained for retry:', error);
          break;
        }
      }
    } finally { flushingRef.current = false; }
  };

  useEffect(() => {
    window.addEventListener('online', flushPending);
    return () => window.removeEventListener('online', flushPending);
  }, [user?.username]);

  useEffect(() => {
    if (user && readyUsername === user.username && navigator.onLine && pendingQueue.length) void flushPending();
  }, [user?.username, readyUsername, pendingQueue.length]);

  return (
    <SyncContext.Provider value={{ addPending, addPendingKid, pendingCount: pendingQueue.length }}>
      {children}
    </SyncContext.Provider>
  );
};

export const useSync = () => {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSync must be used within a SyncProvider');
  }
  return context;
};
