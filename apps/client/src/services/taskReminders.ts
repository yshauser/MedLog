import { TaskEntry } from '../types';
import { timeAndDateFormatter } from './uiUtils';

export const reminderTime = (timeInDay: string): string | null => {
  const match = timeInDay.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (match) return `${match[1].padStart(2, '0')}:${match[2]}`;
  if (/בוקר|morning/i.test(timeInDay)) return '08:00';
  if (/צהר|noon|lunch/i.test(timeInDay)) return '12:00';
  if (/ערב|evening|dinner/i.test(timeInDay)) return '19:00';
  return null;
};

export const shouldRemind = (task: TaskEntry, now: Date): boolean => {
  const time = reminderTime(task.timeInDay);
  if (!time || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` !== time) return false;
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(timeAndDateFormatter.formatDateForCalc(task.taskStartDate));
  const end = new Date(start);
  end.setDate(start.getDate() + task.taskDays - 1);
  if (date < start || date > end) return false;
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return !(task.takesHistory?.find(record => record.date === key)?.takes.some(Boolean));
};
