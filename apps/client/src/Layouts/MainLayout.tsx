// src/layouts/MainLayout.tsx
import React, { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAuth } from '../Users/AuthContext';
import LoginDialog from '../components/LoginDialog';
import { Header } from '../components/Header';
import { Navigation } from '../components/Navigation';
import { HomePage } from '../Pages/HomePage'
import { LogPage } from '../Pages/LogPage';
import { MedicinesPage } from '../Pages/MedicinesPage';
import { KidsPage } from '../Pages/KidsPage';
import { NotFoundPage } from '../Pages/NotFound';
import { LogEntry } from '../types';
import ScheduledPage from '../Pages/ScheduledPage';
import UserManagement from '../Pages/Settings/UserManagement';
import MedicineManagement from '../Pages/Settings/MedicineManagement';
import PublicRegistration from '../Pages/PublicRegistration';
import { NetworkStatusBanner } from '../components/NetworkStatusBanner';
import { BabysitterManagementPage } from '../Pages/BabysitterManagementPage';
import { MyKidsPage } from '../Pages/MyKidsPage';

export const MainLayout = () => {
  const [logData, setLogData] = useState<LogEntry[]>([]);
  const { user } = useAuth();

  return (
    <div className="min-h-screen app-shell">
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
    </div>
  );
};
