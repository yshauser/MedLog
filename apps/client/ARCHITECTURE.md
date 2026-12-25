<div dir="rtl">

# MedLog (תרופותי) — תיעוד ארכיטקטורה למפתחים

גרסת אפליקציה: `2.0.01` · עודכן: 2026-12-25 · הוראות התקנה והרצה: [README.md](./README.md)

## תוכן עניינים

1. [סקירה כללית ו-Tech Stack](#1-סקירה-כללית-ו-tech-stack)
2. [מבנה תיקיות](#2-מבנה-תיקיות)
3. [ארכיטקטורת נתונים (Firestore Schema)](#3-ארכיטקטורת-נתונים-firestore-schema)
4. [זרימת נתונים ולוגיקה עסקית](#4-זרימת-נתונים-ולוגיקה-עסקית)
5. [ניתוב וקומפוננטות מרכזיות](#5-ניתוב-וקומפוננטות-מרכזיות)
6. [בעיות ידועות ומגבלות](#6-בעיות-ידועות-ומגבלות)

---

## 1. סקירה כללית ו-Tech Stack

MedLog היא אפליקציית PWA לניהול ותיעוד תרופות במשפחה: תיעוד מתן תרופה וחום, חישוב מינון מומלץ לפי משקל או גיל, משימות תרופה תקופתיות עם לוח מעקב, שיוך שמרטפים (babysitters) וניהול משפחות ומשתמשים.

אין שרת backend ייעודי. האפליקציה היא SPA שמדברת ישירות עם Firebase.

| תחום | טכנולוגיה | גרסה ב-`package.json` |
|---|---|---|
| Build & Dev Server | Vite + `@vitejs/plugin-react` | `^5.3.4` |
| UI Framework | React, React DOM | `^18.3.1` |
| שפה | TypeScript (`strict`, `noEmit`) | `^5.7.2` |
| Routing | `react-router-dom` | `^7.1.0` |
| Backend | `firebase`: Firestore, Authentication (Google), Hosting | `^11.10.0` |
| Styling | Tailwind CSS + PostCSS + Autoprefixer | `^3.4.17` |
| Icons | `lucide-react` | `^0.468.0` |
| Calendar | FullCalendar (`daygrid`, `interaction`) | `^6.1.15` |
| Drag & Drop | `@hello-pangea/dnd` | `^17.0.0` |
| Date Picker | `react-datepicker` | `^8.0.0` |
| i18n | `i18next`, `react-i18next`, language detector | `^25.2.1` / `^15.5.2` |
| PWA | `vite-plugin-pwa` (Workbox, `autoUpdate`) | `^1.2.0` |
| Testing | Vitest, Testing Library, jsdom | `^4.1.0` |
| Runtime | Node.js | `>=26.15.1 <27` |

`date-fns` מופיעה ב-`dependencies`, אך אין לה `import` ישיר ב-`src`.

**ניהול State:** אין ספרייה ייעודית (לא Redux ולא Zustand). ה-State מחולק כך:

| מקור | תוכן |
|---|---|
| `AuthContext` | `user`, `users`, `families`, `kids`, `kidsLoading` ופעולות ניהול משתמשים |
| `SyncContext` | תור כתיבות offline (`logs`, `kids`) ו-`pendingCount` |
| `MedicineManager` (static class) | קטלוג התרופות בזיכרון. עדכון מוכרז באירוע `medlog:medicines-updated` |
| `MainLayout` | `logData`, משותף ל-`HomePage` ול-`LogPage` דרך Props |
| Local State | כל שאר הנתונים, ב-`useState` של המסך |

**Custom Hooks:** `useAuth`, `useSync`, `useNetworkStatus`, `useFirestoreSync`.

---

## 2. מבנה תיקיות

<div dir="ltr">

```text
MedLog/
├── .github/workflows/deploy.yml   # CI: test, tsc, build, deploy
└── apps/client/                   # the application (run all commands from here)
    ├── firebase.json              # Hosting + Firestore config
    ├── .firebaserc                # default Firebase project
    ├── firestore.rules            # Security Rules
    ├── firestore.indexes.json     # empty: no composite indexes
    ├── vite.config.ts             # Vite, PWA, Vitest, alias "@" -> /src
    ├── public/                    # static files, copied as-is into dist/
    └── src/
        ├── main.tsx               # entry point; loads the medicine catalog
        ├── App.tsx                # SplashScreen, AuthProvider, SyncProvider, Router
        ├── firebase.js            # Firebase init: app, db, auth, offline cache
        ├── firebase.d.ts          # types for firebase.js
        ├── types.ts               # domain interfaces and enums
        ├── Layouts/               # MainLayout: Header, Routes, bottom Navigation
        ├── Pages/                 # route screens
        │   └── Settings/          # UserManagement, MedicineManagement
        ├── Forms/                 # modal forms: kid, medicine, scheduled task
        ├── components/            # shared components and dialogs
        ├── context/               # SyncContext (offline queue)
        ├── Users/                 # AuthContext; users.json (reference data, not imported)
        ├── hooks/                 # network status and Firestore sync hooks
        ├── services/              # Firestore access and business logic
        ├── i18n/                  # i18next setup; locales he.json, en.json
        ├── migration/             # one-off data migrations
        ├── test/                  # Vitest unit tests
        ├── assets/                # flags and images
        └── plans/                 # planning notes (historical, may be outdated)
```

</div>

### שכבת ה-Services

| קובץ | אחריות |
|---|---|
| `firestoreService.ts` | CRUD גנרי (`getCollection`, `addDocument`, `updateDocument`, `deleteDocument`, `batchUpdate`) ו-wrappers ל-`kids`, `medicines`, `tasks`, `logs` |
| `medicineManager.ts` | טעינת הקטלוג, חיפוש, `calculateDosage()` |
| `medicineAccess.ts` | `canUseMedicine()`: אילו תרופות משפחה רשאית לראות |
| `logManager.ts` | טעינה, שמירה, מחיקה וייצוא JSON של היומן |
| `kidManager.ts` | טעינת ילדים, `calculateAge()`, בדיקת עדכניות משקל |
| `TaskManager.ts` | טעינת משימות, `calculateRemainingDays()` |
| `taskReminders.ts` | `reminderTime()`, `shouldRemind()` |
| `babysitterManager.ts` | שיוכים, presets ויומן פעילות |
| `assignmentAccess.ts` | `isAssignmentActive()` |
| `registrationService.ts` | בקשות הרשמה: שליחה, אישור, דחייה |
| `intervalLabel.ts`, `uiUtils.ts` | עיצוב טקסט, תאריכים ושעות |

---

## 3. ארכיטקטורת נתונים (Firestore Schema)

בשימוש **12 Collections ברמת השורש**. **אין Sub-collections**: נתונים מקוננים (`entries`, `takesHistory`, `aliases`) נשמרים כ-arrays בתוך המסמך. בעמודה "שדה", הסימן `?` מציין שדה אופציונלי.

### מפת קשרים

הקשרים לוגיים בלבד, Firestore אינו אוכף אותם.

| מקור | יעד | מפתח קישור |
|---|---|---|
| `users.familyId`, `kids.familyId`, `tasks.familyId`, `logs.familyId` | `families` | Document ID |
| `families.ownerId` | `users` | `username` |
| `families.medicineIds[]` | `medicines` | Document ID |
| `logs.kidName`, `tasks.taskUser` | `kids` | **שם הילד** (לא ID) |
| `babysitter_assignments.kidId` | `kids` | Document ID |
| `babysitter_assignments.babysitterEmail` | `users.email` | אימייל |

> שינוי שם של ילד מנתק ממנו את המשימות ואת רשומות היומן שאין בהן `familyId`.

### פורמטים של תאריכים

| שדה | פורמט |
|---|---|
| `logs.logDate` / `logs.logHour` | `dd/MM/yy` / `HH:mm` |
| `kids.birthDate`, `kids.lastUpdated` | `dd/MM/yyyy` |
| `tasks.taskStartDate`, `tasks.taskEndDate` | `dd/MM/yyyy` |
| `tasks.takesHistory[].date` | `yyyy-MM-dd` |
| שדות זמן ב-`babysitter_*` | ISO 8601 `string` |
| `registration_requests.timestamp`, `reviewedAt` | Firestore `Timestamp` |

### `user_access`

Document ID: האימייל באותיות קטנות. זהו מקור ההרשאות של ה-rules.

| שדה | Type | תפקיד |
|---|---|---|
| `username` | `string` | מסמך ה-`users` המקושר |
| `familyId` | `string` | המשפחה |
| `role` | `'admin' \| 'owner' \| 'user'` | הרשאה |

נכתב ב-batch יחד עם `users` (`addUser`, `updateUser`, `removeUser`).

### `families`

Document ID: `admin-family` למשפחת המנהל, אחרת `Date.now().toString()`.

| שדה | Type | תפקיד |
|---|---|---|
| `name` | `string` | שם המשפחה |
| `ownerId` | `string` | `username` של בעל המשפחה |
| `medicineIds?` | `string[]` | תרופות ציבוריות שנבחרו. חסר = כל הקטלוג הציבורי; `[]` = אף תרופה |

משפחה שנוצרת דרך `addUser` שומרת גם שדה `id` ומתחילה עם `medicineIds: []`.

### `users`

Document ID: ה-`username`. למנהל העל: `admin`.

| שדה | Type | תפקיד |
|---|---|---|
| `username` | `string` | מזהה המשתמש |
| `role` | `'admin' \| 'owner' \| 'user'` | הרשאה ב-UI |
| `familyId` | `string` | המשפחה |
| `kidOrder?` | `string[]` | סדר הילדים המועדף. ריק = לפי גיל |
| `email?` | `string` | התאמה לחשבון Google |
| `authProvider?` | `'google' \| 'test'` | נקבע לפי קיום `email` |

### `kids`

Document ID: `Date.now().toString()`.

| שדה | Type | תפקיד |
|---|---|---|
| `id` | `string` | זהה ל-Document ID |
| `name` | `string` | שם, ומפתח קישור ל-`logs` ול-`tasks` |
| `birthDate?` | `string` | לחישוב גיל |
| `weight?` | `number` | ק"ג, לחישוב מינון |
| `favoriteMedicine?` | `string` | שם (`hebName`) תרופה שנבחרת אוטומטית |
| `lastUpdated` | `string` | מועד העדכון האחרון, לצביעת משקל לא עדכני |
| `familyId` | `string` | המשפחה |
| `familyName` | `string` | עותק denormalized של שם המשפחה |

`age` מחושב ב-client ואינו נשמר בטופס הילדים. השדה `family` מופיע ב-interface `Kid` אך הקוד אינו כותב אותו.

### `logs`

Document ID: `crypto.randomUUID()` (רשומות ישנות עשויות להשתמש בפורמט אחר).

| שדה | Type | תפקיד |
|---|---|---|
| `id` | `string` | זהה ל-Document ID |
| `logDate`, `logHour` | `string` | מועד התיעוד |
| `kidName` | `string` | שם הילד |
| `temperature` | `string` | חום (הקלט מוגבל ל-34–43) |
| `selectedMedicine` | `string` | `hebName` של התרופה. יכול להיות ריק |
| `actualDosage` | `string` | המינון שניתן בפועל |
| `familyId?` | `string` | חובה לצפייה של המשפחה; רשומה בלעדיו נראית למנהל בלבד |
| `kidId?`, `medicineId?` | `string` | קישור לילד ולתרופה; משמשים את ה-rules לשמרטפים |
| `performedBy?` | `string` | `username` של השמרטף |
| `performedByRole?` | `'babysitter'` | מסומן רק בתיעוד של שמרטף |

### `tasks`

Document ID: `Date.now().toString()`.

| שדה | Type | תפקיד |
|---|---|---|
| `id`, `familyId` | `string` | מזהה ומשפחה |
| `kidId?` | `string` | הילד; נדרש לגישת שמרטף |
| `taskUser` | `string` | שם הילד |
| `taskLabel` | `string` | שם המשימה |
| `medicine` | `string` | שם התרופה |
| `dose` / `doseUnits?` | `number` / `string` | מינון ויחידות |
| `taskStartDate` / `taskEndDate?` | `string` | טווח הטיפול |
| `taskDays` | `number` | משך. `365` = תרופה קבועה יומית, `52` = שבועית (לפי הטופס) |
| `timesPerDay` | `number` | מספר נטילות ביום |
| `timeInDay` | `string` | שעה `HH:mm` או מילה כמו "בוקר" |
| `withFood?`, `comment?` | `string` | הנחיות והערות |
| `takesHistory?` | `{ date: string; takes: boolean[] }[]` | מעקב נטילות לפי יום |

### `medicines`

Document ID: מזהה התרופה (תרופה חדשה: `Date.now().toString()`).

| שדה | Type | תפקיד |
|---|---|---|
| `id`, `name`, `hebName` | `string` | מזהה, שם לועזי, שם עברי |
| `type` | `MedicineType` | `suspension`, `caplets`, `granules`, `capsules`, `suppositories`, `oralDrops`, `inhalers`, `ointments` |
| `targetAudience` | `string` | בנתונים קיימים: `ילדים`, `מבוגרים`, `כולם` (וגם `kids`, ראו סעיף 6) |
| `activeIngredient` / `activeIngredients?` | `string` / `string[]` | חומרים פעילים |
| `concentration` / `concentrations?` | `string` / `string[]` | ל-`suspension` |
| `strength` | `string` | לשאר הסוגים |
| `visibility?` | `'public' \| 'private'` | חסר = ציבורית |
| `familyIds?` | `string[]` | משפחות מורשות לתרופה פרטית |
| `prescriptionRequired?` | `'yes' \| 'no'` | תרופת מרשם |
| `aliases?` | `{ name, hebName, company }[]` | שמות מסחריים |
| `entries` | `array` | כללי מינון, מבנה לפי `type` |

מבנה `entries`:

| סוגים | שדות (`number`) |
|---|---|
| `suspension`, `oralDrops` | `w_low`, `w_high?`, `dos_low`, `dos_high?`, `perDay_low`, `perDay_high`, `maxDay`, `maxDayPerKg`, `formulaX?`, `formulaY?` |
| כל השאר | `age_low`, `age_high?`, `dos_low`, `dos_high`, `hoursInterval_low`, `hoursInterval_high`, `maxDay` |

`calculateDosage()` תומך גם בשדה הישן `dos` (ב-`suspension`) וברשומות `oralDrops` מבוססות גיל (`age_low`).

### `metadata`

מסמך יחיד: `medicineMetadata`. שדות: `defaultUnits`, `activeIngredients`, `targetAudience`, `version`, `lastUpdated`, `migratedAt`. נטען על ידי `MedicineManager.initialize()`, אך ה-getters שלו אינם בשימוש ב-UI כיום.

### `babysitter_assignments`

Document ID: `{kidId}_{email}` (ה-rules מאתרים לפיו). מסמך אחד לכל צמד שמרטף–ילד. שדות נוספים: `expiresAtMs?` (`number`, לאכיפת התוקף) ו-`privateMedicines?` (עותק של התרופות הפרטיות שהותרו).

| שדה | Type | תפקיד |
|---|---|---|
| `id` | `string` | מזהה |
| `babysitterEmail`, `babysitterUsername` | `string` | השמרטף |
| `kidId`, `kidName` | `string` | הילד |
| `familyId`, `familyName` | `string` | המשפחה |
| `createdByOwner` | `string` | מי יצר |
| `allowedMedicines`, `allowedTaskIds` | `string[]` | מה מותר לתעד ולסמן |
| `assignedAt`, `expiresAt?`, `revokedAt?` | `string` | מועדים |
| `status` | `'active' \| 'expired' \| 'revoked'` | מצב. ביטול אינו מוחק את המסמך |

### `babysitter_presets`

Document ID: `{kidId}_{encodeURIComponent(email)}`. זוכר את ההרשאות האחרונות לשיוך חוזר.

שדות: `id`, `kidId`, `babysitterEmail`, `familyId` (`string`), `allowedMedicines`, `allowedTaskIds` (`string[]`), `updatedAt` (`string`).

### `babysitter_activity_log`

Document ID: `crypto.randomUUID()`. יומן audit.

| שדה | Type |
|---|---|
| `id`, `assignmentId`, `familyId`, `kidId`, `kidName` | `string` |
| `babysitterEmail`, `performedBy`, `details`, `timestamp` | `string` |
| `type` | `'assigned' \| 'unassigned' \| 'expired' \| 'config_updated' \| 'medicine_given' \| 'task_checked' \| 'task_unchecked'` |

### `registration_requests`

Document ID: אוטומטי (`addDoc`).

| שדה | Type | תפקיד |
|---|---|---|
| `username`, `email`, `familyName` | `string` | פרטי הבקשה |
| `notes?` | `string` | הערות |
| `status` | `'pending' \| 'approved' \| 'rejected'` | מצב |
| `timestamp` | `Timestamp` | `serverTimestamp()` |
| `reviewedBy?`, `reviewedAt?`, `rejectionReason?` | `string` / `Timestamp` / `string` | תוצאת הבדיקה |

### Queries

ה-rules מתירים רק שאילתות מוגבלות, ולכן משתמש שאינו `admin` שואל תמיד לפי מה שמותר לו:

| Collection | תנאי |
|---|---|
| `kids`, `logs`, `tasks`, `users` | `familyId ==` |
| `babysitter_assignments` | `familyId ==` (owner) או `babysitterEmail ==` (שמרטף) |
| `babysitter_presets`, `babysitter_activity_log` | `familyId ==` |
| `medicines` | `visibility == 'public'`, ובנפרד `private` + `familyIds array-contains` |
| `registration_requests` | `status ==` |

שמרטף קורא `kids` ו-`tasks` מסמך-מסמך לפי השיוך. `useTaskReminders` משתמש ב-`onSnapshot` על משימות המשפחה; שאר הנתונים נטענים לפי דרישה.

### כללי אבטחה (`firestore.rules`)

הזהות נקבעת לפי `user_access/{email}` של אימייל מאומת. חשבון Google לא רשום אינו מקבל גישה (מלבד תרופות ציבוריות, `metadata` ושליחת בקשת הרשמה).

| Collection | קריאה | כתיבה |
|---|---|---|
| `user_access` | המשתמש עצמו; owner ב-`get` לפי כתובת; admin | admin; owner למשפחתו |
| `users` | המשפחה | admin; owner למשפחתו; כל אחד ל-`kidOrder` שלו |
| `families` | המשפחה | admin; owner רק `medicineIds`, `ownerId` |
| `kids` | המשפחה, שמרטף משויך | admin, owner |
| `logs` | המשפחה | המשפחה; שמרטף: create של תרופה מותרת |
| `tasks` | המשפחה; שמרטף: משימות מותרות | המשפחה; שמרטף: `takesHistory` בלבד |
| `medicines` | ציבוריות: כולם; פרטיות: המשפחה | admin; owner לפרטיות שלו |
| `metadata` | כולם | admin |
| `babysitter_*` | owner (שיוך: גם השמרטף) | owner; ביומן הפעילות גם שמרטף, create בלבד |
| `registration_requests` | admin | create: כולם; update: admin |

admin רואה ועורך את נתוני כל המשפחות. רק מנהל העל יכול להקצות `role: 'admin'`. הבדיקות: `src/test/rules/`.

---

## 4. זרימת נתונים ולוגיקה עסקית

### תרשים כללי

```mermaid
flowchart TD
    subgraph UI["UI: Pages, Forms, Components"]
        Screens["Screens and Dialogs"]
    end

    subgraph State["State: Context and Hooks"]
        AuthCtx["AuthContext / useAuth"]
        SyncCtx["SyncContext / useSync"]
        Net["useNetworkStatus / useFirestoreSync"]
    end

    subgraph Services["Services"]
        Managers["KidManager, LogManager, TaskManager, babysitterManager"]
        Meds["MedicineManager (in-memory catalog)"]
        Reg["registrationService"]
        FS["firestoreService"]
    end

    subgraph Firebase["Firebase"]
        SDK["Firestore SDK"]
        Cache[("IndexedDB cache")]
        Cloud[("Cloud Firestore")]
        Auth["Firebase Auth (Google)"]
    end

    Queue[("localStorage: offline queue")]

    Screens --> AuthCtx
    Screens --> Managers
    Screens --> Meds
    Screens --> Reg
    Screens -->|"offline: logs, kids"| SyncCtx
    Screens -->|"CRUD"| FS
    Screens --> Net

    SyncCtx <--> Queue
    SyncCtx -->|"flush on online"| FS
    AuthCtx --> Managers
    AuthCtx -->|"users, families"| SDK
    AuthCtx <--> Auth
    Managers --> FS
    Meds --> FS
    Reg --> SDK
    FS --> SDK
    SDK <--> Cache
    SDK <--> Cloud
    Net -.->|"waitForPendingWrites"| SDK
```

הדרך חזרה: ה-Service מחזיר `Promise`, והמסך מעדכן `setState` (או `setKids` ב-`AuthContext`). לאחר כתיבה, רוב המסכים מעדכנים את ה-State המקומי בלי לטעון מחדש.

### עליית האפליקציה

1. `App` מציג `SplashScreen`, ו-`AuthProvider` ממתין ל-`onAuthStateChanged`.
2. למשתמש מחובר: `loadSession` קורא את `user_access`, ואז את המשפחה והמשתמשים המותרים.
3. `MedicineManager.initialize(viewer)` טוען את הקטלוג לפי ההרשאות.
4. ללא `user` מוצג `LoginDialog`. אחרת `AuthContext` טוען את `kids`.

### תיעוד מתן תרופה

```mermaid
sequenceDiagram
    actor U as User
    participant D as MedicineDialog
    participant M as MedicineManager
    participant L as LogManager
    participant S as SyncContext
    participant F as Firestore

    U->>D: בחירת ילד ותרופה
    D->>M: calculateDosage(name, weight, age)
    M-->>D: מינון מומלץ
    U->>D: שמירה
    alt online
        D->>L: addLog(entry)
        L->>F: setDoc logs/{id}
    else offline
        D->>S: addPending("logs", "add", entry)
        Note over S: localStorage, נשלח כשחוזר החיבור
    end
    D->>D: setLogData (עדכון מקומי)
```

### לוגיקה עסקית מרכזית

- **חישוב מינון:** `suspension` לפי משקל; `oralDrops` לפי משקל (או גיל ברשומות מבוססות גיל); שאר הסוגים לפי גיל. שדה "מינון בפועל" מתמלא בערך הגבוה בטווח המומלץ.
- **חישוב גיל:** `calculateAge()` מחזיר תמיד **שנים**: מעוגלות מגיל שנתיים, ושבר (חודשים / 12) מתחת לכך. `formatAge()` מציג חודשים.
- **עדכניות משקל:** `checkLastUpdatedStatus()` מסמן באדום לפי גיל: מעל 3 — 12 חודשים, מעל 1 — 6 חודשים, אחרת חודש.
- **גישה לתרופות:** `canUseMedicine()`. מנהל רואה הכול; תרופה `private` לפי `familyIds`; תרופה ציבורית לפי `medicineIds` של המשפחה.
- **התראות:** `useTaskReminders` (ב-`MainLayout`) בודק כל 30 שניות כשהאפליקציה פתוחה.

### Offline ו-PWA

| מנגנון | תפקיד |
|---|---|
| `persistentLocalCache` + `persistentMultipleTabManager` | cache ו-queue של Firestore ב-IndexedDB, עם fallback ל-`memoryLocalCache` |
| `SyncContext` | תור נפרד ל-`logs` ול-`kids`, נשמר לכל משתמש |
| Workbox | precache לקבצי האפליקציה; `NetworkFirst` ל-`firestore.googleapis.com` |

ב-Web SDK, ה-`Promise` של `setDoc` / `deleteDoc` מסתיים רק לאחר אישור השרת, גם כשהנתון כבר נכתב ל-cache. לכן הכתיבות עוברות דרך `settleWrite()`, שאינו ממתין ב-offline וממתין עד 4 שניות ב-online.

מפתחות אחסון בדפדפן: `medlog:pending:<username>` (ב-`localStorage`), `medlog:reminder:<taskId>:<date>` (ב-`sessionStorage`).

### Authentication

Google Sign-In בלבד (`signInWithPopup`), עם התאמה ל-`user_access`. ללא התאמה מתבצע `signOut`. **מנהל העל** (`SUPER_ADMIN_EMAIL` ב-`src/constants.ts`, וגם ב-`firestore.rules`) נוצר אוטומטית בכניסה ראשונה. לפיתוח: `VITE_USE_EMULATORS=true`.

### Authorization ב-UI

| יכולת | `admin` | `owner` | `user` |
|---|---|---|---|
| צפייה בילדים, ביומן ובמשימות | כל המשפחות | המשפחה | המשפחה |
| הוספה, עריכה ומחיקה של ילדים | כן | כן | לא |
| `/settings/users` | כל המשתמשים | המשפחה | לא |
| `/settings/medicines` | כל התרופות | תרופות פרטיות של המשפחה | לא |
| בחירת קטלוג משפחתי | לא | כן | לא |
| `/babysitter` | לא | כן | לא |
| אישור בקשות הרשמה | כן | לא | לא |

**שמרטף** אינו `role`. כל משתמש עם `email` שקיים עבורו שיוך פעיל רואה את `/my-kids`. לפני כל פעולה השיוך נבדק מחדש (`verifyAssignment`), ונדרש חיבור לרשת.

### הרשמה

`/register` → `submitRegistration` → `registration_requests` (`pending`) → מנהל מאשר ב-`RegistrationReview` → `addUser` יוצר משפחה ומשתמש `owner` → הסטטוס מתעדכן ל-`approved`. לא נשלח אימייל, ומסך ההצלחה אומר זאת.

---

## 5. ניתוב וקומפוננטות מרכזיות

עץ הבסיס:

<div dir="ltr">

```text
App
├── SplashScreen
└── AuthProvider
    └── SyncProvider
        └── BrowserRouter
            └── MainLayout
                ├── /register -> PublicRegistration
                └── * -> Header, NetworkStatusBanner, LoginDialog | Routes, Navigation
```

</div>

| Path | מסך | קומפוננטות ו-Services מרכזיים | גישה |
|---|---|---|---|
| `/` | `HomePage` | כרטיסי ילדים, `MedicineDialog` | מחובר |
| `/log` | `LogPage` | טבלה עם סינון, מיון, עריכה וייצוא; `LogManager` | מחובר |
| `/scheduled` | `ScheduledPage` | `AddScheduledTaskForm`, `TaskCalendar`, `TaskManager` | מחובר |
| `/medicines` | `MedicinesPage` | עיון לפי סוג או קהל יעד; טבלאות מינון | מחובר |
| `/kids` | `KidsPage` | `AddKidForm`, `DragDropContext` | מחובר |
| `/settings/users` | `UserManagement` | `UserFormDialog`, `RegistrationReview`, `migrateLegacyAccess` | `admin`, `owner` |
| `/settings/medicines` | `MedicineManagement` | `AddMedicineForm` | `admin`, `owner` |
| `/babysitter` | `BabysitterManagementPage` | שיוכים, הרשאות ויומן פעילות | `owner` (נבדק במסך) |
| `/my-kids` | `MyKidsPage` | סימון נטילות, `MedicineDialog` | משתמש עם `email` |
| `/register` | `PublicRegistration` | `registrationService` | ציבורי |
| `*` | `NotFoundPage` | | |

### קומפוננטות משותפות

| קומפוננטה | תפקיד | Props עיקריים |
|---|---|---|
| `Header` | תפריט צד, בחירת שפה, התנתקות | — |
| `Navigation` | סרגל תחתון; לשונית "שמרטפות" כשיש שיוך | — |
| `MedicineDialog` | תיעוד תרופה וחום | `isOpen`, `onClose`, `kidName`, `kidWeight`, `kidAge`, `logData`, `setLogData`, `allowedMedicines`, `beforeSave`, `onSaved` |
| `TaskCalendar` | לוח FullCalendar לסימון נטילות | `task`, `onClose`, `onUpdateTask` |
| `LoginDialog` | התחברות | `onClose` |
| `NetworkStatusBanner` | מצב offline / syncing / synced | — |

### i18n

`he` היא שפת ה-fallback, וכיוון המסמך (`rtl` / `ltr`) נקבע לפי השפה. הכיסוי חלקי: טקסטים רבים (למשל `ScheduledPage`, `Navigation`, מסכי השמרטפות וההרשמה) מקודדים בעברית.

### Migrations

| קובץ | מטרה | הפעלה |
|---|---|---|
| `migration/migrateLegacyAccess.ts` + `accessPlan.ts` | יוצר `user_access`, משלים `familyId` / `kidId`, מעביר שיוכים למזהה החדש ומסמן תרופות `public` | כפתור "התאם נתונים", למנהל העל. חובה אחרי השדרוג |
| `migration/dataMigration.ts` | טעינה ראשונית מ-`medicines.json` | דרך `MigrationRunner` (לא מחובר ל-`App`). דורש התחברות כ-`admin` |

### Testing, CI ו-Deployment

- `npm test`: לוגיקה ב-`src/test/`. `npm run test:rules`: ה-rules מול Emulator. אין בדיקות קומפוננטה.
- `deploy.yml`: ב-push ל-`master`: בדיקות, `tsc`, `lint`, `build`, פריסה ל-Hosting ול-rules.
- מסכים נטענים ב-`React.lazy`, והספריות הגדולות ב-chunks נפרדים.

---

## 6. בעיות ידועות ומגבלות

ממצאי הסקירה מ-2026-12-25 תוקנו; הפירוט והפעולות שנותרו: [`src/plans/findings.md`](./src/plans/findings.md).

- רשומות ישנות ששם הילד בהן אינו חד-משמעי נשארות ללא `familyId` ונראות למנהל בלבד.
- קישור לפי שם ילד עדיין קיים ב-`logs.kidName` וב-`tasks.taskUser`.
- כיסוי ה-i18n חלקי, ויש 21 אזהרות lint.

מגבלות נוספות: [`src/plans/IMPLEMENTATION-STATUS.md`](./src/plans/IMPLEMENTATION-STATUS.md).

</div>
