// src/components/Navigation.tsx
import { useEffect, useState } from 'react';
import { Home, CalendarCheck2, Pill, Users, ScrollText, Baby } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../Users/AuthContext';
import { getBabysitterAssignments } from '../services/babysitterManager';

export const Navigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [hasAssignments, setHasAssignments] = useState(false);

  useEffect(() => {
    if (!user?.email) { setHasAssignments(false); return; }
    const refresh = () => getBabysitterAssignments(user.email!).then(a => setHasAssignments(a.length > 0))
      .catch(() => setHasAssignments(false));
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [user?.email]);

  const navItems = [
    { icon: Home, label: 'בית', path: '/' },
    { icon: ScrollText, label: 'תיעוד', path: '/log' },
    { icon: CalendarCheck2, label: 'תקופתי', path: '/scheduled' },
    { icon: Pill, label: 'תרופות', path: '/medicines' },
    { icon: Users, label: 'ילדים', path: '/kids' },
    ...(hasAssignments ? [{ icon: Baby, label: 'שמרטפות', path: '/my-kids' }] : [])
  ];

  return (
    <footer className="bottom-navigation">
      <nav className="flex justify-around items-center px-2 py-2 max-w-3xl mx-auto">
        {navItems.map(({ icon: Icon, label, path }) => (
          <button 
            key={path}
            onClick={() => navigate(path)}
            className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl transition-colors ${
              location.pathname === path 
                ? 'text-emerald-900 bg-emerald-100 font-bold'
                : 'text-slate-500 hover:text-emerald-700'
            }`}
            aria-label={label}
          >
            <Icon size={24} />
            <span className="text-sm">{label}</span>
          </button>
        ))}
      </nav>
    </footer>
  );
};