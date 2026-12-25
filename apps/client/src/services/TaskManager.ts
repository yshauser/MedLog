// TaskManager.ts
import { DailyTakes, TaskEntry } from '../types';
import { getTasks, getTasksByFamily } from './firestoreService';
import { timeAndDateFormatter } from './uiUtils';

export class TaskManager {
  static async loadTasks(): Promise<TaskEntry[]> {
    try {
      const data = await getTasks();
      console.log('Tasks manager load ', { data });

      return data;
    } catch (error) {
      console.error('Error loading tasks:', error);
      throw error;
    }
  }

  static async loadTasksByFamily(familyId: string): Promise<TaskEntry[]> {
    try {
      const data = await getTasksByFamily(familyId);
      console.log('Tasks manager load by family ', { data });

      return data;
    } catch (error) {
      console.error('Error loading tasks by family:', error);
      throw error;
    }
  }
}

export const filterTakesHistory = (history: DailyTakes[], start: Date, end: Date): DailyTakes[] => {
  const from = timeAndDateFormatter.toDateKey(start);
  const to = timeAndDateFormatter.toDateKey(end);
  return history.filter(record => record.date >= from && record.date <= to);
};

export const validateTask = (task: Partial<TaskEntry>): string | null => {
  if (!task.taskUser) return 'יש לבחור ילד/ה';
  if (!task.medicine?.trim()) return 'יש למלא שם תרופה';
  if (!task.taskStartDate) return 'יש לבחור תאריך התחלה';
  if (!(Number(task.taskDays) >= 1)) return 'מספר הימים חייב להיות 1 לפחות';
  if (!(Number(task.timesPerDay) >= 1)) return 'מספר הפעמים ביום חייב להיות 1 לפחות';
  return null;
};

export const calculateRemainingDays = (endDate: string): number => {
  if (!endDate) return 0;
  const [day, month, year] = endDate.split('/');
  const end = new Date(Number(year), Number(month) - 1, Number(day));
 
  // Get today's date (set time to 00:00:00 to avoid inconsistencies)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const remainingDays = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  // return Math.max(0, remainingDays);
  return Math.max(0, remainingDays);
  };
