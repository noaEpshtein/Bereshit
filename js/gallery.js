/* ===== gallery.js - סינון הגלריה לפי סוג וצבע =====
   כל כרטיס בגלריה כבר כתוב עם שורת תיאור כמו "דיוקן · שחור-לבן".
   הקובץ קורא את השורות האלה, בונה מהן כפתורי סינון, ומסתיר כרטיסים שלא מתאימים.
   הכפתורים נוצרים כאן ולא כתובים ב-HTML: בלי JavaScript הם לא היו עושים כלום,
   ולכן עדיף שבמצב כזה הם פשוט לא יופיעו. נטען עם defer. */

const products = document.querySelector('.products');
const cards = [...products.querySelectorAll('.product')];   // [...] - הופך לרשימה רגילה

/* קריאת הסוג והצבע מכל כרטיס.
   split(' · ') - חותך את "דיוקן · שחור-לבן" בנקודה האמצעית לשני חלקים.
   trim() - מוריד רווחים מיותרים מהקצוות.
   card.dataset.type - שומר את הסוג על הכרטיס עצמו כ-data-type="דיוקן", לשימוש בסינון */
for (const card of cards) {
    const [type, color] = card.querySelector('p').textContent.split('·').map((part) => part.trim());
    card.dataset.type = type;
    card.dataset.color = color;
}

/* רשימות האפשרויות, בלי כפילויות.
   new Set(...) - אוסף שבו כל ערך מופיע פעם אחת בלבד. הסדר נשמר לפי ההופעה הראשונה בגלריה */
const types = [...new Set(cards.map((card) => card.dataset.type))];
const colors = [...new Set(cards.map((card) => card.dataset.color))];

/* מה שנבחר עכשיו. 'הכל' - בלי סינון */
const chosen = { type: 'הכל', color: 'הכל' };

/* ----- בניית אזור הסינון ----- */
const filters = document.createElement('div');
filters.className = 'filters';

/* שורת סטטוס: "מוצגים 5 מתוך 17 ציורים".
   aria-live="polite" - קורא מסך מקריא את השורה כשהיא משתנה, אחרי שסיים את מה שהקריא */
const status = document.createElement('p');
status.className = 'filter-status';
status.setAttribute('aria-live', 'polite');

/* makeGroup: בונה קבוצת כפתורים אחת ("סוג" או "צבע").
   role="group" + aria-label - קורא מסך יודע שהכפתורים שייכים יחד ומה שם הקבוצה.
   aria-pressed - כפתור "לחיץ": "true" כשהוא הנבחר. ה-CSS צובע לפיו את הכפתור הנבחר */
function makeGroup(label, key, options) {
    const group = document.createElement('div');
    group.className = 'filter-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);

    const title = document.createElement('span');
    title.className = 'filter-title';
    title.textContent = `${label}:`;
    group.append(title);

    for (const option of ['הכל', ...options]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'chip';
        button.textContent = option;
        button.setAttribute('aria-pressed', String(option === chosen[key]));
        button.addEventListener('click', () => {
            chosen[key] = option;
            /* מעדכנים את כל הכפתורים בקבוצה: רק זה שנלחץ מסומן */
            group.querySelectorAll('.chip').forEach((chip) => {
                chip.setAttribute('aria-pressed', String(chip === button));
            });
            applyFilter();
        });
        group.append(button);
    }
    return group;
}

/* applyFilter: מסתירה כל כרטיס שלא מתאים לבחירה, ומעדכנת את שורת הסטטוס.
   card.hidden = true - מוסיף לכרטיס את המאפיין hidden (ב-style.css: .product[hidden] לא מוצג) */
function applyFilter() {
    let shown = 0;
    for (const card of cards) {
        const typeOk = chosen.type === 'הכל' || card.dataset.type === chosen.type;
        const colorOk = chosen.color === 'הכל' || card.dataset.color === chosen.color;
        card.hidden = !(typeOk && colorOk);
        if (!card.hidden) {
            shown++;
        }
    }
    status.textContent = shown === 0
        ? 'אין ציורים שמתאימים לבחירה הזו. נסו שילוב אחר.'
        : `מוצגים ${shown} מתוך ${cards.length} ציורים`;
}

filters.append(makeGroup('סוג', 'type', types), makeGroup('צבע', 'color', colors), status);

/* before - מכניס את אזור הסינון לדף, ממש לפני רשת הכרטיסים */
products.before(filters);
applyFilter();
