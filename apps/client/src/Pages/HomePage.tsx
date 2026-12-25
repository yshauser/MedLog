// src/pages/Home/HomePage.tsx
import React, { useState } from 'react';
import { MedicineDialog } from '../components/MedicineDialog';
import { LogEntry, Kid } from '../types';
import { useAuth } from '../Users/AuthContext';
import { formatAge } from '../services/kidManager';
import { useTranslation } from 'react-i18next';
import {useNavigate} from 'react-router-dom';
import { ArrowLeft, CalendarDays, Plus, Thermometer } from 'lucide-react';

interface HomePageProps {
  logData: LogEntry[];
  setLogData: React.Dispatch<React.SetStateAction<LogEntry[]>>;
}

export const HomePage: React.FC<HomePageProps> = ({ logData, setLogData }) => {
  const { t } = useTranslation();
  const { user, families, kids, kidsLoading } = useAuth();
  const [selectedKid, setSelectedKid] = useState<Kid | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [selectedFamilyFilter, setSelectedFamilyFilter] = useState<string>('all');

  const isAdminFamilyMember = user?.role === 'admin';
  const navigate = useNavigate();

  const filteredKids = isAdminFamilyMember && selectedFamilyFilter !== 'all'
    ? kids.filter(k => k.familyId === selectedFamilyFilter)
    : kids;

  const handleKidClick = (kid: Kid) => {
    console.log ('home page, handle kid click', {kid});
    setSelectedKid(kid);
    setIsDialogOpen(true);
  };

  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-7 space-y-6">
      <section className="page-heading relative overflow-hidden">
        <div className="relative z-10">
          <span className="eyebrow">הבית של הבריאות המשפחתית</span>
          <h1>שלום, {user?.username}</h1>
          <p>תיעוד פשוט ומדויק של מה שחשוב למשפחה שלך.</p>
        </div>
        <div aria-hidden="true" className="absolute -left-8 -bottom-16 w-44 h-44 rounded-full border-[22px] border-white/10" />
      </section>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => navigate('/log')} className="surface-card text-right flex flex-col gap-2 hover:border-emerald-400">
          <Thermometer className="text-emerald-700" size={25} /><span className="font-bold">יומן טיפול</span>
          <span className="text-xs text-slate-500">תיעוד התרופות והחום</span>
        </button>
        <button onClick={() => navigate('/scheduled')} className="surface-card text-right flex flex-col gap-2 hover:border-emerald-400">
          <CalendarDays className="text-emerald-700" size={25} /><span className="font-bold">טיפולים מתוכננים</span>
          <span className="text-xs text-slate-500">מעקב נטילות במקום אחד</span>
        </button>
      </div>
      {isAdminFamilyMember && (
        <div className="w-full max-w-2xl mb-4 flex items-center gap-3">
          <label className="text-sm font-medium text-gray-700 whitespace-nowrap">{t('kids.filterFamily')}</label>
          <select
            value={selectedFamilyFilter}
            onChange={e => setSelectedFamilyFilter(e.target.value)}
            className="p-2 border rounded text-sm"
          >
            <option value="all">{t('kids.allFamilies')}</option>
            {families
              .filter(f => f.id !== 'admin-family')
              .map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
          </select>
        </div>
      )}
      <section>
        <div className="flex items-end justify-between mb-3">
          <div><span className="eyebrow !text-emerald-700">תיעוד מהיר</span>
            <h2 className="text-xl font-extrabold">למי נתנו טיפול?</h2></div>
          <span className="text-sm text-slate-500">{filteredKids.length} ילדים</span>
        </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
        {kidsLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-gray-200 animate-pulse p-4 rounded-lg shadow-md h-14" />
            ))
          : filteredKids.map((kid, index) => (
              <button
                key={kid.id || index}
                onClick={() => handleKidClick(kid)}
                className="surface-card flex items-center gap-4 text-right group hover:border-emerald-500 hover:-translate-y-0.5 transition-transform"
              >
                <span className="w-12 h-12 shrink-0 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-xl font-extrabold">{kid.name.charAt(0)}</span>
                <span className="flex-1"><strong className="block text-lg">{kid.name}</strong>
                  <span className="text-xs text-slate-500">{kid.age !== undefined ? `גיל ${formatAge(kid.age)}` : 'תיעוד טיפול'}{kid.weight ? ` · ${kid.weight} ק״ג` : ''}</span>
                </span>
                <ArrowLeft size={18} className="text-emerald-600 group-hover:-translate-x-1 transition-transform" />
              </button>
            ))
        }
      </div>
      
      {/* <button 
        onClick={() => setIsQuickAddOpen(true)}
        className="bg-emerald-600 text-white w-32 h-32 rounded-full shadow-md hover:bg-emerald-700 transition-colors flex items-center justify-center text-xl"
      >
        {t('home.logMedicine')}
      </button> */}
      {filteredKids.length == 0 && !kidsLoading && (user?.role === 'admin' || user?.role === 'owner') && (
        <button 
          onClick={() => navigate('/kids', { state: { openAddForm: true } })}
          className="mt-4 w-full surface-card flex items-center justify-center gap-2 font-semibold text-emerald-800"
        >
          <Plus size={20}/>{t('home.noKids')}
        </button>
      )}
      </section>


      <MedicineDialog
        isOpen={isDialogOpen}
        onClose={() => {
          console.log ('onClose', {selectedKid});
          setIsDialogOpen(false);
          setSelectedKid(null);
        }}
        kidName={selectedKid?.name ?? ''}
        kidId={selectedKid?.id}
        familyId={selectedKid?.familyId}
        kidWeight={selectedKid?.weight ?? undefined}
        kidAge={selectedKid?.age ?? undefined}
        kidFavoriteMedicine = {selectedKid?.favoriteMedicine ?? undefined}
        logData={logData}
        setLogData={setLogData}
      />
      <MedicineDialog
        isOpen={isQuickAddOpen}
        onClose={() => {
          console.log ('onClose quick add');
          setIsQuickAddOpen(false);
        }}
        logData={logData}
        setLogData={setLogData}
        isQuickAdd={true}
        />
    </main>
  );
};
