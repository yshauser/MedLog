import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { MedicineManager } from './services/medicineManager';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
  const refreshMedicines = () => MedicineManager.initialize()
    .then(() => window.dispatchEvent(new Event('medlog:medicines-updated')))
    .catch(error => console.error('Medicine data could not be loaded:', error));
  void refreshMedicines();
  window.addEventListener('online', refreshMedicines);
}