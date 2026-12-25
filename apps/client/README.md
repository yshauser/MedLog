<div dir="rtl">

# MedLog (תרופותי)

אפליקציית PWA לניהול ותיעוד תרופות במשפחה. React + TypeScript + Vite, עם Firebase (Firestore, Authentication, Hosting).

תיעוד טכני: [ARCHITECTURE.md](./ARCHITECTURE.md)

## דרישות מוקדמות

- **Node.js** `26.15.1` ומעלה, מתחת ל-`27` (ראו `.nvmrc`)
- **npm**
- **Firebase project** וחשבון Google
- **Firebase CLI**: `npm install -g firebase-tools`
- **Java 25** ומעלה, עבור ה-Firebase Emulator

## התקנה

כל הפקודות מורצות מתוך `apps/client`.

<div dir="ltr">

```bash
git clone https://github.com/yshauser/MedLog.git
cd MedLog/apps/client
npm ci
```

</div>

## הרצה מקומית מול Emulator (מומלץ)

לא נדרש Firebase project, ואין נגיעה בנתונים אמיתיים. ההגדרות נמצאות ב-`.env.emulator`. הריצו בשני טרמינלים:

<div dir="ltr">

```bash
npm run emulators       # Auth + Firestore, UI on http://127.0.0.1:4000
npm run dev:emulator    # http://localhost:5173
```

</div>

לחצו "כניסה עם Google" וצרו בחלון של ה-Emulator חשבון עם האימייל של מנהל העל (`yshauser@gmail.com`). משם אפשר ליצור משפחות ומשתמשים.

## הרצה מול Firebase אמיתי

העתיקו את `.env.example` ל-`.env` ומלאו את הערכים מ-Firebase Console: ‏Project settings ← Your apps ← Web app. אחר כך:

<div dir="ltr">

```bash
npm run dev
```

</div>

> **שימו לב:** כאן כל שינוי נשמר ב-project שב-`.env`. אל תעבדו כך מול production.

## הקמת Firebase project חדש

נדרש רק אם אינכם עובדים מול project קיים.

1. צרו project והוסיפו לו **Web app**.
2. ב-**Authentication** הפעילו את ספק **Google**, וודאו ש-`localhost` מופיע ב-Authorized domains.
3. צרו **Cloud Firestore** database.
4. החליפו את אימייל מנהל העל `yshauser@gmail.com` באימייל שלכם ב:
   - `src/constants.ts`
   - `firestore.rules`
5. חברו את ה-CLI ל-project ופרסו את הכללים:

<div dir="ltr">

```bash
firebase login
firebase use --add
npm run deploy:rules
```

</div>

6. הריצו `npm run dev` והתחברו עם Google באימייל של מנהל העל. המסמכים `users/admin` ו-`families/admin-family` ייווצרו אוטומטית.
7. הוסיפו תרופות דרך התפריט: הגדרות ← ניהול תרופות.


## הוספת משתמשים

המנהל יוצר משתמש עם אימייל Google במסך ניהול המשתמשים, או מאשר בקשה מ-`/register`. משתמש ללא אימייל אינו יכול להתחבר.

## שדרוג התקנה קיימת (פעם אחת)

הגרסה הזו אוכפת הרשאות לפי משפחה, והנתונים הקיימים צריכים התאמה.

1. בצעו גיבוי (export) של Firestore.
2. פרסו את ה-Hosting ואת ה-rules יחד (`npm run deploy:all`, או push ל-`master`).
3. **מיד** התחברו כמנהל העל, פתחו ניהול משתמשים ולחצו **"התאם נתונים"**. עד אז משתמשים אחרים אינם יכולים להתחבר.
4. בדקו את הדיווח: אימיילים כפולים, ויומנים ומשימות ללא שיוך (נראים למנהל בלבד). ההתאמה אינה מוחקת דבר ואפשר להריץ אותה שוב.

## Scripts

| פקודה | תיאור |
|---|---|
| `npm run dev` | שרת פיתוח |
| `npm run dev:emulator` | שרת פיתוח מול ה-Emulator |
| `npm run emulators` | Firebase Emulators |
| `npm run test:rules` | בדיקות `firestore.rules` |
| `npm run build` | build ל-`dist/` (ללא בדיקת types) |
| `npm run preview` | הגשה מקומית של `dist/` |
| `npx tsc --noEmit` | בדיקת types |
| `npm test` | הרצת הבדיקות פעם אחת |
| `npm run test:watch` | בדיקות במצב watch |
| `npm run test:ui` | Vitest UI |
| `npm run lint` | ESLint (כולל TypeScript) |
| `npm run deploy` | build ופריסה ל-Hosting |
| `npm run deploy:rules` | פריסת `firestore.rules` |
| `npm run deploy:all` | build ופריסה מלאה |

לפני commit:

<div dir="ltr">

```bash
npm test
npm run test:rules
npx tsc --noEmit
npm run lint
npm run build
```

</div>

## פריסה

ה-project ברירת המחדל ב-`.firebaserc` הוא `trufoti-aad54`. פקודות `deploy` משנות את הסביבה החיה, לכן ודאו מול איזה project אתם עובדים (`firebase use`).

**כל push ל-`master` בודק, בונה ופורס את האתר ואת ה-rules** (`.github/workflows/deploy.yml`). נדרשים ה-GitHub Secrets: כל משתני `VITE_FIREBASE_*`, וגם `FIREBASE_SERVICE_ACCOUNT` ו-`FIREBASE_TOKEN`.

## פתרון תקלות

| תסמין | מה לבדוק |
|---|---|
| `auth/invalid-api-key` או מסך ריק | `.env` קיים ב-`apps/client` ומלא; הפעילו מחדש את `npm run dev` |
| `auth/unauthorized-domain` | הוסיפו את ה-domain ב-Authentication ← Settings |
| `Missing or insufficient permissions` | למשתמש יש מסמך `user_access`; בהתקנה קיימת הריצו "התאם נתונים" |
| "החשבון אינו רשום" | צרו מסמך משתמש עם אותו `email` |
| `EBADENGINE` בהתקנה | גרסת Node אינה בטווח הנדרש |

</div>
