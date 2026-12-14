/* ===== lightbox.js - שיפורים לחלונות התצוגה (בגלריה ובקומיקסים) =====
   החלונות עצמם עובדים ב-CSS בלבד, עם :target (ראו style.css): לחיצה על ציור משנה את
   הכתובת ל-#v-3, והחלון עם id="v-3" מוצג. הקובץ הזה מוסיף:
   1. מקלדת: Esc סוגר, חץ שמאלה = הבא, חץ ימינה = הקודם (האתר מימין לשמאל, כמו החיצים במסך).
   2. החלקה בטלפון: החלקה ימינה = הבא, שמאלה = הקודם.
   3. מעבר בין ציורים בלי למלא את כפתור "חזרה" של הדפדפן בכל ציור שעברו בו.
   4. כשמסננים את הגלריה (gallery.js) - החיצים מדלגים על ציורים מוסתרים.
   5. הדף שמאחור לא נגלל כשהחלון פתוח, והפוקוס עובר לחלון ובחזרה (בשביל מקלדת וקורא מסך).
   6. בגלריה: מונה מתחת לציור, למשל "3 מתוך 6" (סופר רק ציורים שמוצגים אחרי הסינון).
   נטען עם defer. */

const boxes = document.querySelectorAll('.lightbox');

/* openBox: מחזירה את החלון שפתוח עכשיו (שהוא ה-:target), או null אם אף חלון לא פתוח */
function openBox() {
    return document.querySelector('.lightbox:target');
}

/* isVisible: האם הציור עם ה-id הזה מוצג בגלריה (ולא הוסתר בסינון)?
   מחפשים את הקישור שפותח אותו מתוך רשימת הכרטיסים (.product), ובודקים אם הכרטיס hidden.
   closest(סלקטור) - עולה מהאלמנט למעלה בעץ עד שמוצא הורה שמתאים לסלקטור.
   בקומיקסים אין סינון, ולכן התשובה תמיד "כן" */
function isVisible(id) {
    const thumbLink = document.querySelector(`.product a[href="#${id}"]`);
    const card = thumbLink ? thumbLink.closest('.product') : null;
    return !card || !card.hidden;
}

/* showBox: פותחת חלון לפי id (או סוגרת עם '_', id שלא קיים).
   location.replace - משנה את הכתובת בלי להוסיף שלב חדש להיסטוריה,
   כך שכפתור "חזרה" של הדפדפן לא עובר אחורה ציור-ציור */
function showBox(id) {
    window.location.replace(`#${id}`);
}

/* step: מעבר לציור הבא או הקודם. direction הוא 'lb-next' או 'lb-prev' - שם המחלקה של החץ.
   אם הציור שהחץ מצביע עליו מוסתר בסינון, ממשיכים לחץ שלו, עד שמגיעים לציור גלוי.
   guard - הגנה מלולאה אינסופית: אי אפשר לעבור יותר צעדים ממספר החלונות */
function step(direction) {
    const box = openBox();
    const arrow = box ? box.querySelector(`.${direction}`) : null;
    if (!arrow) {
        return;   // אין חץ בכיוון הזה (למשל בעמוד הראשון של קומיקס)
    }
    let target = arrow.getAttribute('href').slice(1);   // slice(1) - בלי ה-# שבהתחלה
    let guard = 0;
    while (!isVisible(target) && guard < boxes.length) {
        const nextArrow = document.getElementById(target).querySelector(`.${direction}`);
        if (!nextArrow) {
            return;
        }
        target = nextArrow.getAttribute('href').slice(1);
        guard++;
    }
    showBox(target);
}

function closeBox() {
    showBox('_');
}

/* ----- לחיצות על החיצים ועל כפתור הסגירה -----
   preventDefault() - מבטל את המעבר הרגיל של הקישור, ובמקומו מפעילים את הפונקציות שלנו */
for (const box of boxes) {
    box.querySelectorAll('.lb-next, .lb-prev').forEach((arrow) => {
        arrow.addEventListener('click', (event) => {
            event.preventDefault();
            step(arrow.classList.contains('lb-next') ? 'lb-next' : 'lb-prev');
        });
    });
    box.querySelectorAll('.lb-x, .lb-bg').forEach((closer) => {
        closer.addEventListener('click', (event) => {
            event.preventDefault();
            closeBox();
        });
    });

    /* ----- החלקה בטלפון -----
       touchstart - האצבע נגעה במסך: שומרים איפה. touchend - האצבע עזבה: בודקים כמה זזה.
       dx - כמה זזה לרוחב (חיובי = ימינה), dy - לגובה.
       מחשיבים כהחלקה רק תנועה של יותר מ-50 פיקסלים, שרובה לרוחב ולא לגובה.
       passive: true - מבטיח לדפדפן שלא נעצור את הגלילה, וכך המגע נשאר חלק */
    let startX = 0;
    let startY = 0;
    box.addEventListener('touchstart', (event) => {
        startX = event.changedTouches[0].clientX;
        startY = event.changedTouches[0].clientY;
    }, { passive: true });
    box.addEventListener('touchend', (event) => {
        const dx = event.changedTouches[0].clientX - startX;
        const dy = event.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            step(dx > 0 ? 'lb-next' : 'lb-prev');
        }
    });
}

/* ----- מקלדת -----
   keydown - נלחץ מקש. event.key - שם המקש. פועלים רק כשחלון פתוח */
document.addEventListener('keydown', (event) => {
    if (!openBox()) {
        return;
    }
    if (event.key === 'Escape') {
        closeBox();
    } else if (event.key === 'ArrowLeft') {
        event.preventDefault();   // שהחץ לא יגלול את הדף
        step('lb-next');
    } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        step('lb-prev');
    }
});

/* ----- כשחלון נפתח או נסגר -----
   hashchange - האירוע שקורה כשהחלק של הכתובת אחרי ה-# משתנה (כלומר: חלון נפתח, התחלף או נסגר).
   lb-open על <html>: ב-style.css הוא עוצר את הגלילה של הדף שמאחורי החלון.
   פוקוס: כשחלון נפתח, הפוקוס עובר לכפתור הסגירה שלו (כך מקלדת וקורא מסך "נמצאים" בחלון).
   כשהוא נסגר, הפוקוס חוזר לתמונה הקטנה של הציור האחרון שראו, ולא קופץ לראש הדף.
   preventScroll: true - העברת הפוקוס לא גוללת את הדף */
let lastOpenId = null;

/* updateCount: כותבת "3 מתוך 6" בתוך כיתוב התמונה (figcaption) של החלון הפתוח.
   רק בדף שיש בו סינון (.filters - הגלריה). בקומיקסים יש כמה קומיקסים נפרדים,
   ולכן שם מונה אחד לכל העמודים לא היה נכון.
   הרשימה: כל הקישורים מהכרטיסים הגלויים, לפי הסדר. indexOf - המקום של הציור הנוכחי ברשימה */
function updateCount(box) {
    if (!document.querySelector('.filters')) {
        return;
    }
    const visibleIds = [...document.querySelectorAll('.product:not([hidden]) a')]
        .map((link) => link.getAttribute('href').slice(1));
    const position = visibleIds.indexOf(box.id) + 1;
    const caption = box.querySelector('figcaption');
    if (!caption || position === 0) {
        return;
    }
    let count = caption.querySelector('.lb-count');
    if (!count) {
        count = document.createElement('span');
        count.className = 'lb-count';
        caption.append(count);
    }
    count.textContent = `${position} מתוך ${visibleIds.length}`;
}

function onHashChange() {
    const box = openBox();
    document.documentElement.classList.toggle('lb-open', Boolean(box));
    if (box) {
        lastOpenId = box.id;
        updateCount(box);
        const closeButton = box.querySelector('.lb-x');
        if (closeButton) {
            closeButton.focus({ preventScroll: true });
        }
    } else if (lastOpenId) {
        const thumbLink = document.querySelector(`a[href="#${lastOpenId}"]:not(.lightbox a)`);
        if (thumbLink) {
            thumbLink.focus({ preventScroll: true });
        }
        lastOpenId = null;
    }
}

window.addEventListener('hashchange', onHashChange);
onHashChange();   // גם בטעינת הדף: אם נכנסו לקישור ישיר לציור (gallery.html#v-3)
