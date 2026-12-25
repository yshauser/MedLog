// src/layouts/MainLayout.tsx
import React, { lazy, Suspense, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAuth } from '../Users/AuthContext';
import LoginDialog from '../components/LoginDialog';
import { Header } from '../components/Header';
import { Navigation } from '../components/Navigation';
import { HomePage } from '../Pages/HomePage'
import { LogEntry } from '../types';
import { NetworkStatusBanner } from '../components/NetworkStatusBanner';
import { useTaskReminders } from '../hooks/useTaskReminders';

const LogPage = lazy(() => import('../Pages/LogPage').then(m => ({ default: m.LogPage })));
const MedicinesPage = lazy(() => import('../Pages/MedicinesPage').then(m => ({ default: m.MedicinesPage })));
const KidsPage = lazy(() => import('../Pages/KidsPage').then(m => ({ default: m.KidsPage })));
const NotFoundPage = lazy(() => import('../Pages/NotFound').then(m => ({ default: m.NotFoundPage })));
const ScheduledPage = lazy(() => import('../Pages/ScheduledPage'));
const UserManagement = lazy(() => import('../Pages/Settings/UserManagement'));
const MedicineManagement = lazy(() => import('../Pages/Settings/MedicineManagement'));
const PublicRegistration = lazy(() => import('../Pages/PublicRegistration'));
const BabysitterManagementPage = lazy(() => import('../Pages/BabysitterManagementPage').then(m => ({ default: m.BabysitterManagementPage })));
const MyKidsPage = lazy(() => import('../Pages/MyKidsPage').then(m => ({ default: m.MyKidsPage })));

export const MainLayout = () => {
  const [logData, setLogData] = useState<LogEntry[]>([]);
  const { user } = useAuth();
  useTaskReminders(user?.familyId);

  return (
    <div className="min-h-screen app-shell">
      <Suspense fallback={<div className="p-6 text-center" role="status">טוען...</div>}>
      <Routes>
        <Route path="/register" element={<PublicRegistration />} />
        <Route path="*" element={
          <div className="app-frame mx-auto min-h-screen flex flex-col">
            <Header />
            <NetworkStatusBanner />
            {!user && <LoginDialog onClose={() => {}} />}
            {user && <Routes>
              <Route path="/" element={<HomePage logData={logData} setLogData={setLogData} />} />
              <Route path="/log" element={<LogPage logData={logData} setLogData={setLogData} />} />
              <Route path="/scheduled" element={<ScheduledPage />} />
              <Route path="/medicines" element={<MedicinesPage />} />
              <Route path="/kids" element={<KidsPage />} />
              <Route path="/settings/users" element={user.role === 'admin' || user.role === 'owner' ? <UserManagement /> : <NotFoundPage />} />
              <Route path="/settings/medicines" element={user.role === 'admin' || user.role === 'owner' ? <MedicineManagement/> : <NotFoundPage />}/>
              <Route path="/babysitter" element={<BabysitterManagementPage />} />
              <Route path="/my-kids" element={<MyKidsPage />} />
              <Route path="*" element={<NotFoundPage/>}/>
            </Routes>}
            {user && <Navigation />}
          </div>
        } />
      </Routes>
      </Suspense>
    </div>
  );
};
