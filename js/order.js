/* ===== order.js - ה-JavaScript של דף ההזמנה (order.html) =====
   הטופס עובד גם בלי הקובץ הזה: הוא נשלח רגיל ל-FormSubmit, ומשם המזמין עובר לדף הסיום.
   הקובץ רק מוסיף שיפורים מעל זה (קוראים לזה "שיפור הדרגתי" - progressive enhancement):
   1. תאריך מינימלי שמתעדכן לבד: לפחות שבועיים מהיום.
   2. מונה תווים חי בשדה "ספרו לנו על הציור".
   3. תצוגה מקדימה של תמונת ההשראה שנבחרה, עם כפתור הסרה.
   4. שליחה ברקע (בלי לעזוב את הדף): אם משהו נכשל, מופיעה הודעה והפרטים נשארים בטופס.
   5. שמירת סיכום ההזמנה, כדי שדף הסיום יוכל להציג אותו.

   הקובץ נטען ב-<head> עם defer: הדפדפן מוריד אותו במקביל לדף,
   ומריץ אותו רק אחרי שכל ה-HTML נקרא. לכן כל האלמנטים כבר קיימים כשהקוד רץ. */


/* ----- איתור האלמנטים בדף -----
   document.querySelector(סלקטור) - מחזיר את האלמנט הראשון שמתאים לסלקטור, בדיוק כמו ב-CSS.
   const - "קבוע": משתנה שלא מחליפים את הערך שלו אחר כך */
const form = document.querySelector('.order-form');
const dateInput = document.querySelector('#date');
const dateHint = document.querySelector('.date-hint');
const notes = document.querySelector('#notes');
const counter = document.querySelector('.counter');
const fileInput = document.querySelector('#reference');
const preview = document.querySelector('.preview');
const previewImg = preview.querySelector('img');
const previewName = preview.querySelector('.preview-name');
const previewRemove = preview.querySelector('.preview-remove');
const submitButton = form.querySelector('button[type="submit"]');
const statusBox = document.querySelector('.form-status');

/* קבועים: מספרים שמופיעים בכמה מקומות בקוד. אם רוצים לשנות - משנים רק כאן */
const MIN_DAYS = 14;                      // כמה ימים מהיום לפחות עד התאריך שבוחרים
const MAX_CHARS = 500;                    // חייב להיות זהה ל-maxlength של ה-textarea
const MAX_FILE_MB = 10;                   // הגודל המרבי של קובץ מצורף ב-FormSubmit
const STORAGE_KEY = 'bereshit-order';     // השם שתחתיו נשמר הסיכום (גם success.js משתמש בו)


/* ===== 1. תאריך מינימלי ומקסימלי ===== */

/* toInputDate: הופכת תאריך של JavaScript (Date) לטקסט בפורמט ששדה date מבין: שנה-חודש-יום.
   getMonth() מחזיר 0 לינואר ו-11 לדצמבר, ולכן מוסיפים 1.
   padStart(2, '0') - משלים לשתי ספרות עם אפס מקדימה: 5 הופך ל-"05" */
function toInputDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/* new Date() - התאריך והשעה של עכשיו.
   setDate(מספר) - משנה את היום בחודש. אם המספר עובר את סוף החודש, JavaScript ממשיך לבד לחודש הבא */
const earliest = new Date();
earliest.setDate(earliest.getDate() + MIN_DAYS);
const latest = new Date();
latest.setFullYear(latest.getFullYear() + 1);

dateInput.min = toInputDate(earliest);
dateInput.max = toInputDate(latest);

/* toLocaleDateString('he-IL') - כותב את התאריך כמו שנהוג בישראל, למשל 28.12.2026 */
dateHint.textContent = `אפשר לבחור מ-${earliest.toLocaleDateString('he-IL')} (שבועיים מהיום)`;


/* ===== 2. מונה תווים ===== */

/* updateCounter: כותבת כמה תווים הוקלדו מתוך 500.
   classList.toggle(מחלקה, תנאי) - מוסיף את המחלקה אם התנאי נכון ומוריד אם לא.
   המחלקה near-limit צובעת את המונה (order.css) כשנשארו פחות מ-50 תווים */
function updateCounter() {
    const used = notes.value.length;
    counter.textContent = `${used}/${MAX_CHARS} תווים`;
    counter.classList.toggle('near-limit', used > MAX_CHARS - 50);
}

/* addEventListener('input', ...) - מריץ את הפונקציה בכל פעם שהערך בשדה משתנה (כל הקשה) */
notes.addEventListener('input', updateCounter);
updateCounter();


/* ===== 3. תצוגה מקדימה של תמונת ההשראה ===== */

/* URL.createObjectURL(קובץ) - יוצר כתובת זמנית לקובץ שבמחשב של המשתמש,
   כך שאפשר להציג אותו ב-<img> בלי להעלות אותו לשום מקום.
   previewUrl שומר את הכתובת, כדי לשחרר אותה (revokeObjectURL) כשהיא כבר לא צריכה */
let previewUrl = null;

function clearPreview() {
    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }
    preview.hidden = true;
    previewImg.removeAttribute('src');
    fileInput.setCustomValidity('');
}

/* formatSize: גודל קובץ בצורה קריאה. מתחת למגה-בייט - בקילובייטים (KB), אחרת במגה-בייטים (MB).
   Math.round - עיגול למספר שלם. toFixed(1) - ספרה אחת אחרי הנקודה */
function formatSize(bytes) {
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))}KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

/* fileInput.files - רשימת הקבצים שנבחרו. [0] - הראשון (כאן אפשר לבחור רק אחד) */
fileInput.addEventListener('change', () => {
    clearPreview();
    const file = fileInput.files[0];
    if (!file) {
        return;
    }

    /* file.size הוא בבתים (bytes). 1024 * 1024 בתים = מגה-בייט אחד.
       setCustomValidity(הודעה) - הופך את השדה ל"לא תקין" עם ההודעה שלנו.
       כך הדפדפן לא ישלח את הטופס, ויציג את ההודעה ליד השדה, כמו בבדיקות של HTML.
       reportValidity() - מציג את ההודעה מיד, בלי לחכות ללחיצה על שליחה */
    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > MAX_FILE_MB) {
        fileInput.setCustomValidity(`הקובץ גדול מדי (${sizeMb.toFixed(1)}MB). אפשר לצרף עד ${MAX_FILE_MB}MB.`);
        fileInput.reportValidity();
        return;
    }

    previewUrl = URL.createObjectURL(file);
    previewImg.src = previewUrl;
    previewName.textContent = `${file.name} · ${formatSize(file.size)}`;
    preview.hidden = false;
});

/* כפתור "הסרה": מרוקן את שדה הקובץ ומסתיר את התצוגה המקדימה */
previewRemove.addEventListener('click', () => {
    fileInput.value = '';
    clearPreview();
    fileInput.focus();
});


/* ===== כפתור "ניקוי הטופס" =====
   אירוע reset קורה לפני שהדפדפן מרוקן את השדות, ולכן setTimeout(..., 0) מחכה
   רגע אחד עד שהניקוי נגמר, ורק אז מעדכן את המונה ומסתיר את התצוגה המקדימה */
form.addEventListener('reset', () => {
    setTimeout(() => {
        updateCounter();
        clearPreview();
        showStatus('');
    }, 0);
});


/* ===== 4. סיכום ההזמנה, בשביל דף הסיום ===== */

/* buildSummary: עוברת על כל הפרטים שבטופס ובונה רשימה של שורות [כותרת, ערך].
   FormData(form) - אוסף את כל השדות שיש להם name, בדיוק כמו שהם נשלחים.
   השמות (name) של השדות כבר בעברית, ולכן הם משמשים גם ככותרות בסיכום */
function buildSummary(data) {
    const rows = [];
    const customColors = [];

    for (const [name, value] of data.entries()) {
        /* דילוג על: הגדרות FormSubmit (מתחילות ב-_), תיבת האישור, ושדות ריקים */
        if (name.startsWith('_') || name === 'אישור תנאים' || value === '') {
            continue;
        }
        /* value instanceof File - השדה הוא קובץ. בסיכום מספיק שם הקובץ, אם נבחר בכלל */
        if (value instanceof File) {
            if (value.name) {
                rows.push([name, value.name]);
            }
            continue;
        }
        /* ארבעת הצבעים נשמרים בנפרד, ונכנסים לסיכום רק אם בחרו "אחר..." בפלטה */
        if (name.startsWith('צבע ')) {
            customColors.push(value);
            continue;
        }
        if (name === 'תאריך') {
            /* 'T00:00' - כדי ש-JavaScript יבין את התאריך כשעון ישראל ולא כשעון לונדון */
            rows.push([name, new Date(`${value}T00:00`).toLocaleDateString('he-IL')]);
            continue;
        }
        if (name === 'רמת פירוט (1-5)') {
            rows.push(['רמת פירוט', `${value} מתוך 5`]);
            continue;
        }
        if (name === 'פלטת צבעים' && value === 'צבעים משלי') {
            rows.push([name, value, customColors]);   // שורה עם מקום לדוגמאות הצבע
            continue;
        }
        /* שדה האימייל נקרא email (בשביל FormSubmit), אבל בסיכום כותבים "אימייל" */
        rows.push([name === 'email' ? 'אימייל' : name, value]);
    }
    return rows;
}

/* saveSummary: שומרת את הסיכום ב-sessionStorage - "מחסן" קטן בדפדפן ששייך ללשונית הזו,
   ונמחק כשסוגרים אותה. JSON.stringify הופך את הרשימה לטקסט, כי sessionStorage שומר רק טקסט.
   try / catch: יש מצבים (גלישה פרטית בדפדפנים מסוימים) שבהם השמירה נכשלת.
   במקרה כזה פשוט ממשיכים - דף הסיום יציג את הטקסט הרגיל, בלי סיכום */
function saveSummary(rows) {
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
    } catch (error) {
        // אין מה לעשות - הסיכום הוא תוספת, לא חובה
    }
}


/* ===== 5. שליחה ברקע ===== */

/* showStatus: כותבת הודעה מתחת לכפתורים. type קובע את הצבע (ב-order.css):
   'error' - אדום, 'info' - רגיל. טקסט ריק מסתיר את ההודעה (:empty ב-CSS).
   לאלמנט יש role="status", ולכן קורא מסך מקריא את ההודעה כשהיא מופיעה */
function showStatus(message, type = 'info') {
    statusBox.textContent = message;
    statusBox.dataset.type = type;
}

/* כתובת השליחה ברקע של FormSubmit: אותה כתובת כמו ב-action, עם ajax/ באמצע.
   form.getAttribute('action') - הכתובת כמו שהיא כתובה ב-HTML */
const ajaxUrl = form.getAttribute('action').replace('formsubmit.co/', 'formsubmit.co/ajax/');

/* אירוע submit קורה רק אחרי שהדפדפן בדק את כל השדות (required, pattern...) ומצא שהכול תקין.
   async - הפונקציה יכולה "לחכות" (await) לתשובה מהשרת בלי לתקוע את הדף */
form.addEventListener('submit', async (event) => {
    const data = new FormData(form);

    /* מלכודת הרובוטים: אם השדה הנסתר מלא - זה רובוט. לא שולחים כלום */
    if (data.get('_honey')) {
        event.preventDefault();
        return;
    }

    saveSummary(buildSummary(data));

    /* כשמצורפת תמונה - שולחים בדרך הרגילה (בלי preventDefault), כי השליחה ברקע של
       FormSubmit לא מתועדת עם קבצים. הדפדפן עובר ל-FormSubmit, ומשם לדף הסיום (_next) */
    if (fileInput.files.length > 0) {
        return;
    }

    /* preventDefault() - עוצר את השליחה הרגילה (המעבר לדף אחר). מכאן אנחנו שולחים בעצמנו */
    event.preventDefault();

    /* Object.fromEntries - הופך את FormData לאובייקט רגיל { "שם מלא": "...", ... }.
       מוחקים את שדה הקובץ (ריק) ואת _next (רלוונטי רק לשליחה רגילה) */
    const payload = Object.fromEntries(data.entries());
    delete payload['תמונת השראה'];
    delete payload._next;

    /* בזמן השליחה: הכפתור מושבת (disabled), כדי שלא ישלחו פעמיים בטעות */
    submitButton.disabled = true;
    submitButton.textContent = 'שולח...';
    showStatus('');

    try {
        /* fetch - שולח בקשה לשרת ומחזיר את התשובה. await - מחכה לתשובה.
           headers: אומרים ל-FormSubmit שאנחנו שולחים JSON ורוצים לקבל JSON בחזרה */
        const response = await fetch(ajaxUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        const result = await response.json();

        /* FormSubmit מחזיר success: "true" כשהמייל נשלח. String(...) - כי לפעמים זה
           מגיע כטקסט "true" ולפעמים כ-true, וכך שני המקרים נבדקים אותו דבר */
        if (response.ok && String(result.success) === 'true') {
            window.location.href = 'success.html';
            return;
        }

        /* הטופס עוד לא הופעל: FormSubmit מחכה ללחיצה על הקישור במייל ההפעלה */
        const message = String(result.message || '');
        if (message.toLowerCase().includes('activat')) {
            showStatus('הטופס עוד לא הופעל: צריך ללחוץ על "Activate Form" במייל שנשלח מ-FormSubmit, ואז לשלוח שוב.', 'error');
        } else {
            showStatus('ההזמנה לא נשלחה. נסו שוב בעוד רגע, או כתבו לנו במייל (בדף האודות).', 'error');
        }
    } catch (error) {
        /* catch - נכנסים לכאן אם אין אינטרנט, או שהשרת לא ענה בכלל */
        showStatus('ההזמנה לא נשלחה - נראה שאין חיבור לאינטרנט. הפרטים נשמרו בטופס, נסו שוב.', 'error');
    }

    /* הגענו לכאן רק אם משהו נכשל: מחזירים את הכפתור למצב רגיל. הפרטים נשארים בטופס */
    submitButton.disabled = false;
    submitButton.textContent = 'שליחת ההזמנה';
});
