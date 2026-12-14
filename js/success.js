/* ===== success.js - סיכום ההזמנה בדף הסיום (success.html) =====
   לפני השליחה, order.js שומר את פרטי ההזמנה ב-sessionStorage (מחסן קטן של הלשונית).
   כאן קוראים אותם ומציגים טבלה קטנה של "מה הזמנתם".
   אם אין פרטים שמורים (למשל: נכנסו לדף ישירות, או שהשמירה נכשלה) -
   הדף נשאר בדיוק כמו קודם, עם הטקסט הכללי. נטען עם defer, כמו order.js */

const STORAGE_KEY = 'bereshit-order';   // אותו שם כמו ב-order.js

/* readSummary: מחזירה את רשימת השורות, או null אם אין.
   JSON.parse - ההפך של JSON.stringify: הופך את הטקסט השמור חזרה לרשימה.
   try / catch - אם המחסן חסום או שהטקסט פגום, פשוט מתנהגים כאילו אין סיכום */
function readSummary() {
    try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        const rows = saved ? JSON.parse(saved) : null;
        return Array.isArray(rows) && rows.length > 0 ? rows : null;
    } catch (error) {
        return null;
    }
}

const rows = readSummary();

if (rows) {
    /* section.summary נמצא ב-HTML עם hidden, ומתגלה רק כשיש מה להציג */
    const section = document.querySelector('.summary');
    const list = section.querySelector('dl');

    /* אם יש שם מלא - מוסיפים את השם הפרטי לכותרת: "תודה, ישראלה!"
       split(' ')[0] - חותך את השם ברווחים ולוקח את החלק הראשון */
    const nameRow = rows.find((row) => row[0] === 'שם מלא');
    const thanks = document.querySelector('.done h1');
    if (nameRow) {
        thanks.textContent = `תודה, ${nameRow[1].split(' ')[0]}! ההזמנה התקבלה`;
    }

    /* כל שורה הופכת לזוג dt (הכותרת) + dd (הערך) בתוך dl - "רשימת הגדרות".
       document.createElement - יוצר אלמנט חדש. textContent - הטקסט שבתוכו.
       חשוב: textContent ולא innerHTML, כדי שטקסט שהמזמין הקליד לא יפורש כקוד HTML */
    for (const [label, value, colors] of rows) {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;

        /* שורת "צבעים משלי": מוסיפים ריבוע צבע קטן לכל אחד מארבעת הצבעים.
           הבדיקה עם הביטוי הרגולרי מוודאת שזה באמת צבע (# ו-6 תווים הקסדצימליים) */
        if (Array.isArray(colors)) {
            for (const color of colors) {
                if (/^#[0-9a-f]{6}$/i.test(color)) {
                    const dot = document.createElement('span');
                    dot.className = 'color-dot';
                    dot.style.backgroundColor = color;
                    dot.title = color;
                    dd.append(dot);
                }
            }
        }
        list.append(dt, dd);
    }
    section.hidden = false;
}
