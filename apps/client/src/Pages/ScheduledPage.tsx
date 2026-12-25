import React, { useState, useEffect } from 'react';
import { TaskManager, calculateRemainingDays } from '../services/TaskManager';
import { addTask, updateTask as updateTaskDoc, deleteTask as deleteTaskDoc } from '../services/firestoreService';
import {timeAndDateFormatter} from '../services/uiUtils';
import { TaskEntry, Kid } from '../types';
import TaskCalendar from '../components/TaskCalendar';
import AddScheduledTaskForm from '../Forms/AddScheduledTaskForm';
import { CalendarCheck, ChevronDown, ChevronUp, Pencil, Trash } from 'lucide-react';
import { useAuth } from '../Users/AuthContext';
import { KidManager } from '../services/kidManager';
import { shouldRemind } from '../services/taskReminders';

const initialFormData = {
  taskUser: '',
  taskLabel: '',
  taskStartDate: '',
  taskEndDate: '',
  taskDays: 1,
  timesPerDay: 1,
  timeInDay: '',
  dose: 0,
  doseUnits: '',
  medicine: '',
  withFood: 'לא משנה',
  comment: '',
};

type FilterOption = 'הצג משימות בתוקף' | 'הצג משימות סגורות' | 'הצג את כל המשימות';
const FILTER_OPTIONS: Record<string, FilterOption> = {
  ACTIVE: 'הצג משימות בתוקף',
  CLOSED: 'הצג משימות סגורות',
  ALL: 'הצג את כל המשימות'
};

const ScheduledPage = () => {
  const { user, families } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tasks, setTasks] = useState<TaskEntry[]>([]);
  const [kids, setKids] = useState<Kid[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<string|null>(null);
  const [taskToEdit, setTaskToEdit] = useState<TaskEntry>();
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [formData, setFormData] = useState(initialFormData);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskEntry | null>(null);
  const [filteredTasks, setFilteredTasks] = useState<TaskEntry[]>(tasks);
  const [currentFilter, setCurrentFilter] = useState<FilterOption>(FILTER_OPTIONS.ACTIVE);
  const [selectedFamilyFilter, setSelectedFamilyFilter] = useState<string>('all');
  const [remindersEnabled, setRemindersEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  useEffect(() => {
    if (!remindersEnabled || typeof Notification === 'undefined') return;
    const check = () => {
      const now = new Date();
      tasks.filter(task => task.familyId === user?.familyId && shouldRemind(task, now))
        .forEach(task => {
          const key = `medlog:reminder:${task.id}:${now.toDateString()}`;
          if (sessionStorage.getItem(key)) return;
          sessionStorage.setItem(key, '1');
          new Notification(`זמן לטיפול של ${task.taskUser}`, {
            body: `${task.taskLabel} · ${task.medicine}`
          });
        });
    };
    check();
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [remindersEnabled, tasks, user?.familyId]);

  const handleEditTask = (task: TaskEntry) => {
    setTaskToEdit(task);
    if (!task.doseUnits){task.doseUnits = ''}
    if (!task.withFood){task.withFood = 'לא משנה'}
    if (!task.comment){task.comment = ''}
    const startDate = new Date(timeAndDateFormatter.formatDateForCalc(task.taskStartDate));
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + task.taskDays);
    console.log ('handle Edit', {startDate, endDate, task, taskToEdit})
    setFormData({
      taskUser: task.taskUser,
      taskLabel: task.taskLabel,
      taskStartDate: timeAndDateFormatter.formatDateForUI(task.taskStartDate),
      taskEndDate: timeAndDateFormatter.formatDateForUI(endDate.toString()),
      taskDays: task.taskDays,
      timesPerDay: task.timesPerDay,
      timeInDay: task.timeInDay,
      dose: task.dose,
      doseUnits: task.doseUnits,
      medicine: task.medicine,
      withFood: task.withFood,
      comment: task.comment,
    });
    setIsFormOpen(true);
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;

      // Load kids
      const loadedKids = isAdmin
        ? await KidManager.loadKids()
        : await KidManager.loadKidsByFamily(user.familyId);
      setKids(loadedKids);

      // Load tasks scoped to family (admin loads all)
      const loadedTasks = isAdmin
        ? await TaskManager.loadTasks()
        : await TaskManager.loadTasksByFamily(user.familyId);
      console.log('ScheduledPage use effect loaded tasks', { loadedTasks });
      setTasks(loadedTasks);
    };
    const refresh = () => fetchData().catch(error => console.error('Error in useEffect fetchData:', error));
    refresh();
    window.addEventListener('online', refresh);
    return () => window.removeEventListener('online', refresh);
  }, [user]);

  // Apply filter whenever tasks, filter, or family filter changes
  useEffect(() => {
    filterTasks(currentFilter, selectedFamilyFilter);
  }, [tasks, currentFilter, selectedFamilyFilter]);

  const handleUpdateTask = async (taskId: string, updatedData: Partial<TaskEntry>) => {
    try {
      await updateTaskDoc(taskId, updatedData);
      setTasks(prev => prev.map(task =>
        task.id === taskId ? { ...task, ...updatedData } : task
      ));
    } catch (error) {
      console.error('Error updating task:', error);
    }
  };

  const handleDelete = async (taskId: string) => {
    try {
      await deleteTaskDoc(taskId);
      setTasks(prev => prev.filter(task => task.id !== taskId));
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  };

  const handleTaskCalendar = (task: TaskEntry) => {
    // Open the calendar modal or component
    console.log('handleTaskCalendar', {task});
    setShowCalendar(true);
    setSelectedTask(task); // Set the task in state to show the calendar for that task
  };

  const closeCalendar = () => {
    setShowCalendar(false); // Close the calendar when the user is done
  };

  const handleSubmit = async () => {
    const startDate = new Date (timeAndDateFormatter.formatDateForCalc(formData.taskStartDate));
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + formData.taskDays-1);
     console.log ('handle submit', {startDate, endDate}, formData.taskDays)
    const familyId = user?.familyId || '';
    if (taskToEdit) {
      const filteredTakesHistory = (taskToEdit.takesHistory || []).filter(record => {
        const d = new Date(record.date);
        return d >= startDate && d <= endDate;
      });
      const updatedTask: TaskEntry = {
        ...formData,
        familyId: taskToEdit.familyId || familyId,
        id: taskToEdit.id,
        taskStartDate: timeAndDateFormatter.formatDateForUI(startDate.toString()),
        taskEndDate: timeAndDateFormatter.formatDateForUI(endDate.toString()),
        takesHistory: filteredTakesHistory
      };
      await updateTaskDoc(taskToEdit.id, updatedTask);
      setTasks(prev => prev.map(task =>
        task.id === taskToEdit.id ? updatedTask : task
      ));
    } else {
      const newTask: TaskEntry = {
        id: Date.now().toString(),
        familyId,
        ...formData,
        taskStartDate: timeAndDateFormatter.formatDateForUI(startDate.toString()),
        taskEndDate: timeAndDateFormatter.formatDateForUI(endDate.toString())
      };
      await addTask(newTask);
      setTasks(prev => [...prev, newTask]);
    }
    setIsFormOpen(false);
    handleClose();
  };
 
  const handleClose = () => {
    setIsFormOpen(false);
    setTaskToEdit(undefined);
    setFormData(initialFormData);
  };

  const toggleRowExpansion = (taskId: string) => {
    const newExpandedRows = new Set(expandedRows);
    if (newExpandedRows.has(taskId)) {
      newExpandedRows.delete(taskId);
    } else {
      newExpandedRows.add(taskId);
    }
    setExpandedRows(newExpandedRows);
  };

    // Filter tasks based on selected option and optional family filter (admin only)
    const filterTasks = (filterOption: FilterOption, familyFilter = selectedFamilyFilter) => {
      let filtered = [...tasks];

      // Admin family filter
      if (isAdmin && familyFilter !== 'all') {
        filtered = filtered.filter(task => task.familyId === familyFilter);
      }

    const isPast = (date: string) => {
      const [day, month, year] = date.split('/').map(Number);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return new Date(year, month - 1, day) < today;
    };
    // Status filter
      switch (filterOption) {
        case FILTER_OPTIONS.ACTIVE:
          filtered = filtered.filter(task =>
            task.taskEndDate && !isPast(task.taskEndDate)
          );
          break;
        case FILTER_OPTIONS.CLOSED:
          filtered = filtered.filter(task =>
            !task.taskEndDate || isPast(task.taskEndDate)
          );
          break;
        case FILTER_OPTIONS.ALL:
        default:
          break;
      }

      setFilteredTasks(filtered);
    };

    // Handle filter change
    const handleFilterChange = (option: FilterOption) => {
      setCurrentFilter(option);
    };

  const handleTaskDataChange = (data: Partial<TaskEntry>) => {
    setFormData((prev) => ({ ...prev, ...data }));
  };
  
  return (
    <div className="flex-1 flex flex-col p-4 bg-white overflow-auto">

      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">משימות מתוזמנות</h1>
        <button
          onClick={() => setIsFormOpen(true)}
          className="px-3 py-2 sm:px-4 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors text-sm sm:text-base"
        >
          הוסף תרופה תקופתית
        </button>
      </div>
      {typeof Notification !== 'undefined' && Notification.permission !== 'denied' && (
        <button type="button" className="self-start mb-4 rounded-xl border border-emerald-300 px-4 py-2 text-sm text-emerald-800"
          onClick={async () => {
            const permission = await Notification.requestPermission();
            setRemindersEnabled(permission === 'granted');
          }}>
          {remindersEnabled ? 'התראות פעילות בזמן שהאפליקציה פתוחה' : 'הפעל התראות למשימות מתוזמנות'}
        </button>
      )}

      <AddScheduledTaskForm
        isOpen={isFormOpen}
        isEditMode={isEditMode}
        formData={formData}
        kids={kids}
        onClose={handleClose}
        onSubmit={handleSubmit}
        onTaskDataChange={handleTaskDataChange}
      />
  
      <div className="overflow-x-auto">
        {/* Admin family filter */}
        {isAdmin && (
          <div className="mb-3">
            <label className="block text-xs font-medium text-gray-500 mb-1">סינון לפי משפחה</label>
            <select
              className="p-2 border rounded text-sm w-full sm:w-auto"
              value={selectedFamilyFilter}
              onChange={e => setSelectedFamilyFilter(e.target.value)}
            >
              <option value="all">כל המשפחות</option>
              {families
                .filter(f => f.id !== ADMIN_FAMILY_ID)
                .map(f => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap gap-2 mb-4 justify-start">
          {Object.values(FILTER_OPTIONS).map((option) => (
            <button
              key={option}
              onClick={() => handleFilterChange(option)}
              className={`px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                currentFilter === option
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {option}
            </button>
          ))}
        </div>

        {/* Tasks Count */}
        <div className="text-sm text-gray-500 mb-2">
          סה"כ מוצגות {filteredTasks.length} משימות 
        </div>


        <table className="min-w-full bg-white border border-gray-200">
          <thead>
            <tr className="bg-emerald-50">
              <th className="px-1 py-3 border-b text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                פעולות
              </th>
              <th className="px-6 py-3 border-b text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                שם
              </th>
              <th className="px-6 py-3 border-b text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                תרופה
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredTasks.length > 0 ? (
            filteredTasks.map((task) => (
              <React.Fragment key={task.id}>
                <tr 
                  onClick={() => toggleRowExpansion(task.id)}
                  className={`hover:bg-gray-50 cursor-pointer transition-colors ${
                    expandedRows.has(task.id) ? 'bg-gray-50' : ''
                  }`}
                >
                  <td className="border p-2">
                   <div className="flex w-full h-full justify-center items-center gap-4">
                    <button 
                      onClick={() => handleTaskCalendar(task)}
                      className="hover:bg-gray-100 p-1 rounded-full transition-colors"
                      >
                      <CalendarCheck size={16} className="text-emerald-600" />
                    </button>
                    {showCalendar && selectedTask && selectedTask.id === task.id && (
                      <div>
                          <h2 className="text-xl font-semibold mb-4 text-center">בחר תאריך</h2>
                          <TaskCalendar 
                            task={selectedTask}
                            onClose={closeCalendar}
                            onUpdateTask={handleUpdateTask}
                          />
                      </div>
                    )}
                   </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    <div className="flex items-center justify-between">
                      <span>{`${task.taskUser} - ${task.taskLabel}`}</span>
                      <span className="ml-2">
                        {expandedRows.has(task.id) ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {task.medicine}
                  </td>
                </tr>
                {expandedRows.has(task.id) && (
                  <tr className="bg-gray-50">
                    <td colSpan={4} className="px-6 py-4">
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        
                        <div className="flex flex-col items-right gap-2">
                          <p className="font-semibold mb-2">פעולות נוספות:</p>
                          <div className="flex gap-4">
                            <button 
                              onClick={() => handleEditTask(task)}
                              className="hover:bg-gray-100 p-1 rounded-full transition-colors"
                              >
                              <Pencil size={16} className="text-emerald-600" />
                            </button>
                            <button 
                              className="hover:bg-gray-100 p-1 rounded-full transition-colors"
                              onClick={(e) => {
                                e.stopPropagation();
                                setTaskToDelete(task.id);
                                setIsDeleteModalOpen(true);
                              }}
                              >
                              <Trash size={16} className="text-red-500" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <p className="font-semibold mb-2">מועדים:</p>
                          <p>מ: {timeAndDateFormatter.formatDateForUI(task.taskStartDate)}</p>
                          <p>עד: {task.taskEndDate && timeAndDateFormatter.formatDateForUI(task.taskEndDate)}</p>
                          <p>סך הכל <strong>{task.taskDays}</strong> ימים</p>
                          {task.taskEndDate && (calculateRemainingDays(task.taskEndDate)>=0) && (
                            <p>נשארו <strong>{task.taskEndDate && calculateRemainingDays(task.taskEndDate)+1}</strong> ימים</p>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold mb-2">זמני נטילה:</p>
                          <p>מינון: <strong>{task.dose}</strong>{task.doseUnits ? ` ${task.doseUnits}` : ''}</p>
                          <p>פעמים ביום: <strong>{task.timesPerDay}</strong></p>
                          <p>{task.timeInDay === "" ? "" : <strong>{task.timeInDay}</strong>}</p>
                          <p>{task.withFood === "לא משנה" ? "אין קשר לאוכל" : task.withFood}</p>
                        </div>
                        {task.comment && (
                          <div className="col-span-2">
                            <p className="font-semibold mb-2">הערות:</p>
                            <p>{task.comment}</p>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))
            ) : (
              <tr>
                <td colSpan={3} className="px-6 py-4 text-center text-gray-500">
                  לא נמצאו משימות 
                </td>
              </tr>
            )
          }
          </tbody>
        </table>
        {isDeleteModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-800 bg-opacity-50">
          <div className="bg-white p-6 rounded-lg shadow-lg text-center">
            <p className="text-lg font-medium">האם אתה בטוח שברצונך למחוק את הרשומה?</p>
            <div className="mt-4 flex justify-center space-x-4 gap-2">
              <button
                onClick={() => {
                  if (taskToDelete) {
                    handleDelete(taskToDelete);
                  }
                  setIsDeleteModalOpen(false);
                }}
                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
              >
                מחק
              </button>
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default ScheduledPage;