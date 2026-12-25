<div dir="rtl">

# ממצאים לטיפול

תאריך הסקירה: 2026-12-25 · גרסה `2.0.01` · **סטטוס: כל הממצאים תוקנו בקוד ב-2026-12-25. עדיין לא נפרס.**

הממצאים נמצאו בקריאת קוד. מה שאומת בהרצה מסומן **[אומת]**, ומה שתלוי בדפדפן או במכשיר ולא נבדק מסומן **[לבדיקה]**. הנתיבים יחסיים ל-`apps/client`.

אחרי תיקון יש לעדכן גם את `ARCHITECTURE.md` (סעיף 6) ואת האזהרות ב-`USER_GUIDE.md`.

## פעולות שנשארו לבעל המערכת

- [ ] גיבוי / export של Firestore לפני הפריסה.
- [ ] פריסה, ומיד אחריה כניסה כמנהל הראשי ולחיצה על "התאם נתונים" (ראו `README.md`). עד אז משתמשים אחרים לא יוכלו להתחבר.
- [ ] בדיקת הדיווח של ההתאמה: אימיילים כפולים, ויומנים ומשימות ללא שיוך (נראים למנהל בלבד).
- [ ] קבצי F02 נשארים בהיסטוריה של git, ובאתר החי עד לפריסה. לבדוק אם ה-repository ציבורי.

## הערות על התיקונים

- F03: ההרשאות מבוססות על `user_access/{email}`. כניסה עם שם משתמש בלבד הוסרה.
- F11, F12, F13, F17: תוקנו, אך לא נבדקו ידנית בדפדפן או בטלפון.
- F23: תורגמו הטקסטים שנמנו בממצא. כיסוי ה-i18n המלא עדיין חלקי.
- F24: נשארו 21 אזהרות lint קיימות (בעיקר `exhaustive-deps`); `--max-warnings` מוגבל ל-21.
- F26: הקוד פוצל ל-chunks. ה-chunk של Firebase עשוי עדיין להיות גדול.

## קריטי

- [x] **F01 — מינון שגוי לתינוקות.** `calculateAge()` מחזיר חודשים מתחת לגיל שנתיים, ו-`calculateDosage()` מפרש את המספר כשנים. תינוק בן 10 חודשים עלול לקבל מינון של ילד בן 10. מגיל 12 עד 23 חודשים מוחזר רק שארית החודשים. משפיע גם על `checkLastUpdatedStatus()` ועל מיון לפי גיל. (`src/services/kidManager.ts`, `src/services/medicineManager.ts`)
- [x] **F02 — קבצי נתונים ציבוריים.** `public/db/log.tmp` (רשומות יומן עם שמות ילדים) ו-`public/db/users.json.bck` מועתקים ל-build **[אומת]** ולכן מתפרסמים ב-Hosting. האתר החי לא נבדק. (`public/db/`)
- [x] **F03 — אין הפרדת משפחות ב-Security Rules.** כל חשבון Google, גם לא רשום, יכול לקרוא ולשנות `kids`, `logs`, `tasks` ונתוני שמרטפים של כל המשפחות, ולכתוב לעצמו `role: 'owner'`. `users` (כולל אימיילים) ו-`families` קריאים ללא התחברות. (`firestore.rules`)

## גבוה

- [x] **F04 — `ADMIN_FAMILY_ID` לא מוגדר.** `tsc --noEmit` נכשל **[אומת]** ולכן גם ה-CI. מסך `/scheduled` צפוי לקרוס למשתמש `admin`. (`src/Pages/ScheduledPage.tsx`)
- [x] **F05 — משפחה חדשה נוצרת בלי בעלים.** בסימון "משפחה חדשה" רשימת התפקידים מציגה רק `owner`, אך ה-State נשאר `user`, וכך נשמר. (`src/components/UserFormDialog.tsx`)

## בינוני

- [x] **F06 — ה-workflow לא רץ ב-push.** הוא מאזין ל-`main`, וה-branch הוא `master`. (`.github/workflows/deploy.yml`)
- [x] **F07 — ה-CI פורס rules אוטומטית**, למרות ש-`IMPLEMENTATION-STATUS.md` מורה לא לפרוס אותם בלי בדיקה. לשקול יחד עם F06. (`.github/workflows/deploy.yml`)
- [x] **F08 — כתיבה ב-offline לא מסתיימת.** `await` על `setDoc` / `deleteDoc` ממתין לאישור שרת, כך ששמירת משימה או עריכת יומן נתקעות. ההערה ב-`firestoreService.ts` טוענת אחרת. (`src/Pages/ScheduledPage.tsx`, `src/Pages/LogPage.tsx`)
- [x] **F09 — קהל יעד שגוי בתרופה חדשה.** ה-State ההתחלתי `'kids'` והאפשרויות בעברית. ללא שינוי הבחירה התרופה לא מופיעה בסינון לפי קהל יעד. (`src/Forms/AddMedicineForm.tsx`)
- [x] **F10 — שינוי סוג בעריכת תרופה יוצר תרופה נוספת.** שינוי `type` מאפס את הטופס ומייצר `id` חדש, והמסמך הישן נשאר. גם בהוספה השינוי מאפס את כל מה שמולא. (`src/Forms/AddMedicineForm.tsx`)
- [x] **F11 — לא ניתן להזין `0` בשדות מינון.** `value={x || ''}` מציג שדה ריק, וה-`required` חוסם שמירה (למשל `age_low = 0`). ייתכן שגם הקלדת `0.5` מושפעת **[לבדיקה]**. (`src/Forms/AddMedicineForm.tsx`)
- [x] **F12 — משקל וגיל עשרוניים נחסמים בחלון "מתן תרופה"** בגלל `step="1"` בתוך `<form>` **[לבדיקה]**. (`src/components/MedicineDialog.tsx`)
- [x] **F13 — עריכת משימה מוחקת את סימוני היום האחרון** באזורי זמן שלפני UTC: `new Date('yyyy-MM-dd')` מתפרש כ-UTC ומושווה לחצות מקומית **[לבדיקה]**. (`src/Pages/ScheduledPage.tsx`, `handleSubmit`)
- [x] **F14 — אין validation בטופס משימה.** ללא תאריך התחלה המשימה נשמרת בלי תאריכים ומופיעה רק ב"משימות סגורות" / "כל המשימות". (`src/Forms/AddScheduledTaskForm.tsx`)
- [x] **F15 — מחיקה מהיומן ללא אישור.** גם ביטול שיוך שמרטף מתבצע מיד. (`src/Pages/LogPage.tsx`, `src/Pages/BabysitterManagementPage.tsx`)
- [x] **F16 — התראות רק כשמסך "תקופתי" פתוח**, בעוד הכפתור אומר "בזמן שהאפליקציה פתוחה". (`src/Pages/ScheduledPage.tsx`)
- [x] **F17 — התראות בטלפון.** `new Notification()` אינו נתמך בחלק מדפדפני המובייל ועלול להפיל את המסך **[לבדיקה]**. (`src/Pages/ScheduledPage.tsx`)
- [x] **F18 — אין אימייל לאחר הרשמה**, למרות שמסך ההצלחה מבטיח הודעה. (`src/Pages/PublicRegistration.tsx`)
- [x] **F19 — טופס עריכת משתמש:** לא ניתן להסיר אימייל; סימון "משפחה חדשה" בעריכה חסר השפעה; משפחה חדשה בלי שם סוגרת את החלון בלי לשמור ובלי הודעה. (`src/components/UserFormDialog.tsx`, `src/Users/AuthContext.tsx`)
- [x] **F20 — כל בעל משפחה רואה את האימיילים של כל המשתמשים** בהשלמה האוטומטית בשיוך שמרטף. (`src/Pages/BabysitterManagementPage.tsx`)

## נמוך

- [x] **F21 — כותרת שגויה בעריכת משימה:** `setIsEditMode(true)` לא נקרא. (`src/Pages/ScheduledPage.tsx`)
- [x] **F22 — משתמש `user` יכול להוסיף ילד** דרך "הוסף בן משפחה" במסך הבית. (`src/Pages/HomePage.tsx`, `src/Pages/KidsPage.tsx`)
- [x] **F23 — טקסטים באנגלית ב-UI:** סוגי פעולות ביומן השמרטפים, שגיאות אישור הרשמה והתחברות, לוח השנה ומסך 404. כיסוי ה-i18n חלקי.
- [x] **F24 — `npm run lint` לא בודק TypeScript** (`js` / `jsx` בלבד). (`package.json`)
- [x] **F25 — `dataMigration.ts` נכשל בכתיבת `metadata`** כי ה-rules חוסמים. (`src/migration/dataMigration.ts`)
- [x] **F26 — bundle יחיד של כ-1.48MB** **[אומת]**: כדאי code splitting. (`vite.config.ts`)
- [x] **F27 — סדר בפרויקט:** `src/plans/ARCHITECTURE.md` מיושן; אין `.env.example`; קבצי `package-lock.json` ריקים ב-root וב-`apps/`.
- [x] **F28 — משתמש בדיקה לא יכול לגשת לנתונים** תחת ה-rules הנוכחיים, ואין Firebase Emulator. (`src/firebase.js`)

## ממתין מתיעוד קודם

ב-[`IMPLEMENTATION-STATUS.md`](./IMPLEMENTATION-STATUS.md) רשומות מגבלות נוספות, ובהן advisories של `npm audit` (לא נבדקו שוב בסקירה זו) והסכמה של משחות.

</div>
