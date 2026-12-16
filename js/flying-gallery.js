/* ===== flying-gallery.js - הגלריה המעופפת =====
   כל ציור מוצג על כרטיס שמרחף ומסתובב במעגל, כמו קרוסלה בתלת־ממד.
   הכרטיסים הם HTML אמיתי (תמונה, שם וכפתורים), והם מצוירים בתוך <canvas>
   בעזרת HTML-in-Canvas: תכונה חדשה בכרום (פועלת בלי הגדרות מיוחדות מגרסה 157).

   למה זה מיוחד? בקנבס רגיל אפשר לצייר רק צורות ותמונות, והן "מתות": אי אפשר ללחוץ עליהן.
   כאן מציירים אלמנטים של HTML, והם נשארים אמיתיים: הכפתורים לחיצים,
   אפשר לעבור ביניהם עם Tab, וקורא מסך מקריא אותם.

   איך זה עובד, בקצרה:
   1. <canvas content="drawable"> - הקנבס מקבל ילדים של HTML ומסדר אותם, אבל לא מציג אותם בעצמו.
   2. לכל כרטיס יש מאפיין drawable - "מותר לצייר את האלמנט הזה בקנבס".
   3. באירוע paint של הקנבס מציירים כל כרטיס עם ctx.drawElementImage, בכל מקום ובכל גודל שרוצים.
      הדפדפן זוכר איפה כל כרטיס צויר, ולכן לחיצה על הציור מגיעה לכפתור הנכון.

   דפדפן שלא מכיר את התכונה (פיירפוקס, ספארי, כרום ישן) פשוט לא מקבל את הכפתור "כרטיסים מעופפים",
   ומציג את הרשת הרגילה (שגם היא קיבלה הטיה בתלת־ממד, ב-gallery.css).
   נטען עם defer, אחרי gallery.js, כי משתמשים באזור הסינון שהוא בונה. */

/* true - הגלריה המעופפת היא התצוגה הראשונה שרואים בדף.
   false - מתחילים ברשת הרגילה, ועוברים לגלריה המעופפת בכפתור */
const FLYING_FIRST = false;

/* supportsHtmlInCanvas: בודקת אם הדפדפן מכיר את HTML-in-Canvas.
   יוצרים קנבס לבדיקה ונותנים לו content="drawable". דפדפן שמכיר את התכונה "מבין" את המאפיין
   ומחזיר אותו ב-canvas.content. דפדפן שלא מכיר אותה מחזיר undefined.
   בודקים גם שקיימות שתי הפונקציות שנשתמש בהן: requestPaint ו-drawElementImage */
function supportsHtmlInCanvas() {
    const test = document.createElement('canvas');
    test.setAttribute('content', 'drawable');
    return test.content === 'drawable'
        && typeof test.requestPaint === 'function'
        && 'drawElementImage' in CanvasRenderingContext2D.prototype;
}

/* כל הקוד של הגלריה בתוך פונקציה אחת.
   למה? כל קובצי ה-JS בדף חולקים את אותם שמות גלובליים (למשל products ב-gallery.js),
   ומשתנים שמוגדרים בתוך פונקציה לא מתנגשים בהם */
function startFlyingGallery() {
    const grid = document.querySelector('.products');
    const filtersBox = document.querySelector('.filters');
    if (!grid || !filtersBox) {
        return;
    }
    const originals = [...grid.querySelectorAll('.product')];

    /* prefers-reduced-motion: הגדרה במחשב של מי שתנועה על המסך מפריעה לו.
       אם היא פועלת - הקרוסלה לא מסתובבת לבד ולא מרחפת */
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ===== 1. הבמה: פסקת הסבר, הקנבס וכפתורי הסיבוב ===== */
    const stage = document.createElement('div');
    stage.className = 'fly-stage';
    stage.hidden = true;

    const hint = document.createElement('p');
    hint.className = 'fly-hint';
    hint.textContent = 'הכרטיסים מסתובבים במעגל. אפשר לגרור אותם, ללחוץ על החיצים, או לעבור ביניהם עם Tab.';

    const canvas = document.createElement('canvas');
    canvas.className = 'fly-canvas';
    canvas.setAttribute('content', 'drawable');

    /* ===== 2. כרטיס מעופף לכל ציור =====
       לא כותבים את הכרטיסים פעמיים ב-HTML: בונים אותם מהכרטיסים שכבר קיימים ברשת.
       כל כרטיס: article.fly-card > figure > img, h3 (שם), p (תיאור), ושני כפתורים.
       הכפתורים הם קישורים (a) שנראים כמו כפתורים:
       "פתיחה בגדול" - אותו #v-3 כמו בתמונה ברשת, ולכן פותח את אותו חלון תצוגה.
       "להזמין ציור" - לדף ההזמנה */
    const flyCards = originals.map((card) => {
        const thumb = card.querySelector('img');
        const openHref = card.querySelector('a').getAttribute('href');

        const element = document.createElement('article');
        element.className = 'fly-card';
        element.setAttribute('drawable', '');   // "מותר לצייר אותי בקנבס"

        /* cloneNode - העתק של התמונה, עם אותם src, width ו-height.
           loading = 'eager' - נטענת מיד (בקנבס אין "גלילה" שתגרום לה להיטען).
           alt - בלי הסיומת "– פתיחה בגודל מלא", כי כאן התמונה לא קישור.
           draggable = false - שגרירה של הקרוסלה לא "תתפוס" את התמונה */
        const picture = thumb.cloneNode();
        picture.loading = 'eager';
        picture.alt = thumb.alt.split(' – ')[0];
        picture.draggable = false;
        const frame = document.createElement('figure');
        frame.append(picture);

        const title = document.createElement('h3');
        title.textContent = card.querySelector('h2').textContent;

        const info = document.createElement('p');
        info.textContent = card.querySelector('p').textContent;

        const openLink = document.createElement('a');
        openLink.className = 'fly-btn';
        openLink.href = openHref;
        openLink.textContent = 'פתיחה בגדול';
        openLink.draggable = false;

        const orderLink = document.createElement('a');
        orderLink.className = 'fly-btn fly-btn-order';
        orderLink.href = 'order.html';
        orderLink.textContent = 'להזמין ציור';
        orderLink.draggable = false;

        const buttons = document.createElement('div');
        buttons.className = 'fly-buttons';
        buttons.append(openLink, orderLink);

        element.append(frame, title, info, buttons);
        canvas.append(element);

        /* שומרים גם את הכרטיס המקורי: לפיו יודעים אם הסינון הסתיר את הציור */
        return { element, original: card, wasHidden: false };
    });

    /* ===== 3. כפתורי הסיבוב והעצירה ===== */
    const controls = document.createElement('div');
    controls.className = 'fly-controls';

    function makeControl(text, label) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'chip';
        button.textContent = text;
        button.setAttribute('aria-label', label);
        controls.append(button);
        return button;
    }
    const rightButton = makeControl('→', 'סיבוב ימינה');
    const playButton = makeControl('', '');
    const leftButton = makeControl('←', 'סיבוב שמאלה');

    stage.append(hint, canvas, controls);
    grid.after(stage);   // הבמה נכנסת לדף מיד אחרי הרשת

    /* ===== 4. מצב הקרוסלה =====
       angle  - כמה הקרוסלה מסובבת עכשיו (ברדיאנים: סיבוב שלם = 2π, בערך 6.28).
       target - הזווית שאליה היא "שואפת". הכפתורים, הגרירה והסיבוב האוטומטי משנים רק את target,
                ובכל פריים angle מתקרב אליו קצת. כך כל תנועה חלקה, בלי קפיצות */
    let angle = 0;
    let target = 0;
    let playing = !reduceMotion;   // סיבוב אוטומטי
    let hovering = false;          // העכבר על הקרוסלה: עוצרים, כדי שיהיה נוח ללחוץ
    let focusInside = false;       // הפוקוס על כפתור בתוך כרטיס: גם אז עוצרים
    let lastTime = 0;
    let frameRequested = false;
    let failedFrames = 0;

    /* הכרטיסים שהסינון לא הסתיר */
    function shownCards() {
        return flyCards.filter((item) => !item.original.hidden);
    }

    /* הרווח בין כרטיס לכרטיס במעגל: סיבוב שלם חלקי מספר הכרטיסים */
    function gapAngle() {
        return (Math.PI * 2) / Math.max(shownCards().length, 1);
    }

    /* bringToFront: מסובבת את הקרוסלה כך שהכרטיס במקום index יעמוד מקדימה.
       מבין כל הזוויות האפשריות (כל אחת + סיבוב שלם) בוחרים את הקרובה ביותר, כדי לא להסתובב סתם */
    function bringToFront(index) {
        const turn = Math.PI * 2;
        let goal = -index * gapAngle();
        goal += Math.round((angle - goal) / turn) * turn;
        target = goal;
    }

    function updatePlayButton() {
        playButton.textContent = playing ? '⏸ עצירה' : '▶ סיבוב';
        playButton.setAttribute('aria-label', playing ? 'עצירת הסיבוב' : 'הפעלת הסיבוב');
    }
    updatePlayButton();

    rightButton.addEventListener('click', () => {
        target += gapAngle();
    });
    leftButton.addEventListener('click', () => {
        target -= gapAngle();
    });
    playButton.addEventListener('click', () => {
        playing = !playing;
        updatePlayButton();
    });

    /* ===== 5. הציור עצמו: האירוע paint =====
       הדפדפן שולח paint כשצריך לצייר מחדש (למשל כשתמונה סיימה להיטען, או כשהעכבר עבר על כפתור),
       וגם כשמבקשים ממנו עם canvas.requestPaint(). כאן מציירים את כל הכרטיסים */
    const ctx = canvas.getContext('2d');

    canvas.addEventListener('paint', () => {
        try {
            drawCarousel();
        } catch (error) {
            giveUp(error);
        }
        nextFrame();
    });

    /* nextFrame: מבקשת לצייר שוב בפריים הבא, וכך נוצרת אנימציה.
       frameRequested - שומר שתהיה רק בקשה אחת בכל פריים, גם אם paint נשלח כמה פעמים */
    function nextFrame() {
        if (frameRequested || stage.hidden) {
            return;
        }
        frameRequested = true;
        requestAnimationFrame(() => {
            frameRequested = false;
            canvas.requestPaint();
        });
    }

    function drawCarousel() {
        /* dt - כמה מילישניות עברו מהפריים הקודם. כך המהירות זהה במסך מהיר ובמסך איטי.
           Math.min(..., 50) - אחרי הפסקה ארוכה (למשל לשונית שהוסתרה) לא "קופצים" קדימה */
        const now = performance.now();
        const dt = lastTime ? Math.min(now - lastTime, 50) : 16;
        lastTime = now;

        const width = canvas.clientWidth;    // גודל הקנבס על המסך, בפיקסלים של CSS
        const height = canvas.clientHeight;
        if (!width || !canvas.width) {
            return;   // הקנבס עוד לא קיבל גודל
        }

        if (playing && !hovering && !focusInside) {
            target += dt * 0.00025;          // סיבוב אוטומטי איטי
        }
        angle += (target - angle) * Math.min(1, dt * 0.008);   // מתקרבים ל-target בהדרגה

        /* כרטיס שהסינון הסתיר: inert - אי אפשר להגיע אליו עם Tab, וקורא מסך מדלג עליו.
           clearElementGeometry - הדפדפן "שוכח" איפה הוא צויר, כדי שלחיצה שם לא תגיע אליו */
        for (const item of flyCards) {
            const hidden = item.original.hidden;
            if (hidden !== item.wasHidden) {
                item.element.inert = hidden;
                if (hidden && canvas.clearElementGeometry) {
                    canvas.clearElementGeometry(item.element);
                }
                item.wasHidden = hidden;
            }
        }

        /* ctx.reset() - מנקה את הקנבס ומבטל הגדרות מהפריים הקודם.
           ctx.scale - הקנבס מחזיק יותר פיקסלים מגודלו על המסך (במסכים חדים, פי 2 ויותר).
           אחרי ה-scale אפשר לחשוב בפיקסלים של CSS, כמו בשאר האתר */
        ctx.reset();
        ctx.scale(canvas.width / width, canvas.height / height);

        /* --- שלב א: איפה כל כרטיס נמצא במעגל ---
           a - הזווית של הכרטיס במעגל. 0 = הכי קדימה, π = הכי מאחור.
           Math.sin(a) - כמה ימינה או שמאלה (בין 1- ל-1).
           depth - כמה הכרטיס קרוב אלינו: 1 = מקדימה, 0 = מאחור.
           size - כרטיס רחוק קטן יותר. זה מה שנותן את התחושה של תלת־ממד.
           turn - כרטיס בצד המעגל "מסובב" אלינו בצד שלו, ולכן נראה צר יותר */
        const shown = shownCards();
        const gap = gapAngle();
        const placed = shown.map((item, index) => {
            const a = index * gap + angle;
            const depth = (Math.cos(a) + 1) / 2;
            const float = reduceMotion ? 0 : Math.sin(now / 900 + index) * 6;   // ריחוף למעלה ולמטה
            return {
                item,
                depth,
                x: width / 2 + Math.sin(a) * width * 0.36,
                y: height * 0.46 - (1 - depth) * height * 0.1 + float,
                floorY: height - 24 - (1 - depth) * height * 0.1,
                size: 0.5 + depth * 0.5,
                turn: Math.max(0.3, Math.abs(Math.cos(a))),
            };
        });

        /* --- שלב ב: מציירים מהרחוק לקרוב ---
           sort - מסדרים לפי depth, כך שהכרטיסים הקרובים מצוירים אחרונים ומכסים את הרחוקים.
           גם הלחיצות מסתדרות לבד: כל כרטיס שמצויר "עולה למעלה", ולכן הקרוב ביותר מקבל את הלחיצה */
        placed.sort((first, second) => first.depth - second.depth);

        let drawn = 0;
        let lastError = null;
        for (const card of placed) {
            const element = card.item.element;
            const w = element.offsetWidth;
            const h = element.offsetHeight;

            /* save / restore - שומרים את מצב הציור ומחזירים אותו בסוף,
               כדי שההזזה וההקטנה של כרטיס אחד לא ישפיעו על הבא */
            ctx.save();

            /* צל אליפסה על "הרצפה". הכרטיס מרחף מעליו, וזה עוזר לעין להבין שהוא באוויר */
            ctx.globalAlpha = 0.08 + card.depth * 0.17;
            ctx.fillStyle = '#2b2b2b';
            ctx.beginPath();
            ctx.ellipse(card.x, card.floorY, w * card.size * card.turn * 0.45, 7 * card.size, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;

            /* translate - מזיזים את "נקודת האפס" למרכז הכרטיס.
               scale - מקטינים: לרוחב לפי size ו-turn, לגובה רק לפי size */
            ctx.translate(card.x, card.y);
            ctx.scale(card.size * card.turn, card.size);

            /* צל "מודפס" בצבע הדיו, מוזז 5 פיקסלים, כמו הצל של הכרטיסים בשאר האתר */
            ctx.beginPath();
            ctx.roundRect(-w / 2 + 5, -h / 2 + 5, w, h, 10);
            ctx.fill();

            try {
                /* הרגע החשוב: מציירים את האלמנט של HTML עצמו בקנבס.
                   (אלמנט, x, y, רוחב, גובה) - x ו-y הם הפינה, ולכן חצי רוחב וחצי גובה אחורה, כדי שהמרכז יהיה ב-0 */
                ctx.drawElementImage(element, -w / 2, -h / 2, w, h);
                drawn++;

                /* "ערפל": שכבה שקופה בצבע הנייר על הכרטיסים הרחוקים, כך שהם נראים רחוקים יותר */
                ctx.globalAlpha = (1 - card.depth) * 0.5;
                ctx.fillStyle = '#fffdf8';
                ctx.fillRect(-w / 2, -h / 2, w + 6, h + 6);
            } catch (error) {
                lastError = error;   // הכרטיס עוד לא מוכן לציור (למשל ברגע הראשון). ננסה בפריים הבא
            }
            ctx.restore();
        }

        /* אם במשך יותר משנייה וחצי אף כרטיס לא הצליח להצטייר - משהו לא עובד בדפדפן הזה */
        failedFrames = (shown.length && drawn === 0) ? failedFrames + 1 : 0;
        if (failedFrames > 90) {
            throw lastError;
        }
    }

    /* ===== 6. גודל הקנבס =====
       canvas.width ו-canvas.height - כמה פיקסלים יש בקנבס עצמו (לא הגודל על המסך).
       ResizeObserver - מודיע כל פעם שהגודל של הקנבס על המסך משתנה (למשל כשמסובבים טלפון).
       device-pixel-content-box - הגודל בפיקסלים האמיתיים של המסך, כדי שהציור יהיה חד */
    const resizer = new ResizeObserver(([entry]) => {
        const box = entry.devicePixelContentBoxSize;
        canvas.width = box ? box[0].inlineSize : Math.round(entry.contentRect.width * devicePixelRatio);
        canvas.height = box ? box[0].blockSize : Math.round(entry.contentRect.height * devicePixelRatio);
        canvas.requestPaint();
    });
    resizer.observe(canvas, { box: 'device-pixel-content-box' });

    /* ===== 7. גרירה עם העכבר או האצבע =====
       pointer - אירועים שעובדים גם לעכבר וגם למגע.
       גרירה לאורך כל רוחב הקנבס = חצי סיבוב.
       dragged - אם באמת גררו (יותר מ-6 פיקסלים), הלחיצה בסוף היא לא "לחיצה על כפתור" */
    let dragStartX = null;
    let dragStartTarget = 0;
    let dragged = false;

    canvas.addEventListener('pointerdown', (event) => {
        dragStartX = event.clientX;
        dragStartTarget = target;
        dragged = false;
    });
    window.addEventListener('pointermove', (event) => {
        if (dragStartX === null) {
            return;
        }
        const dx = event.clientX - dragStartX;
        if (Math.abs(dx) > 6) {
            dragged = true;
        }
        target = dragStartTarget + (dx / canvas.clientWidth) * Math.PI;
    });
    window.addEventListener('pointerup', () => {
        dragStartX = null;
    });
    window.addEventListener('pointercancel', () => {
        dragStartX = null;
    });

    /* true בסוף - "לפני כולם": תופסים את הלחיצה לפני שהיא מגיעה לקישור, ומבטלים אותה אם זו הייתה גרירה */
    canvas.addEventListener('click', (event) => {
        if (dragged) {
            event.preventDefault();
            event.stopPropagation();
            dragged = false;
        }
    }, true);

    canvas.addEventListener('pointerenter', () => {
        hovering = true;
    });
    canvas.addEventListener('pointerleave', () => {
        hovering = false;
    });

    /* ===== 8. מקלדת =====
       focusin - הפוקוס נכנס לאלמנט בתוך הקנבס (למשל ב-Tab). מסובבים כך שהכרטיס שלו יעמוד מקדימה */
    canvas.addEventListener('focusin', (event) => {
        focusInside = true;
        const card = event.target.closest('.fly-card');
        const index = shownCards().findIndex((item) => item.element === card);
        if (index !== -1) {
            bringToFront(index);
        }
    });
    canvas.addEventListener('focusout', () => {
        focusInside = false;
    });

    /* כשחלון התצוגה נסגר, lightbox.js מחזיר את הפוקוס לתמונה ברשת.
       אבל כשהגלריה המעופפת מוצגת הרשת מוסתרת, ולכן כאן מחזירים את הפוקוס לכפתור "פתיחה בגדול" של אותו ציור */
    let lastOpened = null;
    window.addEventListener('hashchange', () => {
        const open = document.querySelector('.lightbox:target');
        if (open) {
            lastOpened = open.id;
            return;
        }
        if (lastOpened && !stage.hidden) {
            const link = canvas.querySelector(`a[href="#${lastOpened}"]`);
            if (link) {
                link.focus({ preventScroll: true });
            }
        }
        lastOpened = null;
    });

    /* ===== 9. מעבר בין "רשת" ל"כרטיסים מעופפים" =====
       קבוצת כפתורים כמו "סוג" ו"צבע" באזור הסינון, באותו עיצוב (chip) */
    const viewGroup = document.createElement('div');
    viewGroup.className = 'filter-group';
    viewGroup.setAttribute('role', 'group');
    viewGroup.setAttribute('aria-label', 'תצוגה');

    const viewTitle = document.createElement('span');
    viewTitle.className = 'filter-title';
    viewTitle.textContent = 'תצוגה:';

    const gridChip = document.createElement('button');
    gridChip.type = 'button';
    gridChip.className = 'chip';
    gridChip.textContent = 'רשת';

    const flyChip = document.createElement('button');
    flyChip.type = 'button';
    flyChip.className = 'chip';
    flyChip.textContent = 'כרטיסים מעופפים';

    viewGroup.append(viewTitle, gridChip, flyChip);
    filtersBox.insertBefore(viewGroup, filtersBox.querySelector('.filter-status'));

    /* showView: מציגה את הרשת או את הגלריה המעופפת, ומסתירה את השנייה */
    function showView(flying) {
        grid.hidden = flying;
        stage.hidden = !flying;
        gridChip.setAttribute('aria-pressed', String(!flying));
        flyChip.setAttribute('aria-pressed', String(flying));
        if (flying) {
            lastTime = 0;
            canvas.requestPaint();
        }
    }
    gridChip.addEventListener('click', () => showView(false));
    flyChip.addEventListener('click', () => showView(true));

    /* giveUp: אם משהו נכשל בדפדפן מסוים, מוחקים את הגלריה המעופפת וחוזרים לרשת הרגילה,
       כדי שהדף תמיד יעבוד. console.error - ההודעה מופיעה בכלי המפתחים (F12), לשם בדיקה */
    function giveUp(error) {
        console.error('הגלריה המעופפת לא הצליחה לעבוד בדפדפן הזה, חוזרים לרשת הרגילה.', error);
        resizer.disconnect();
        showView(false);
        viewGroup.remove();
        stage.remove();
    }

    showView(FLYING_FIRST);
}

/* מתחילים רק בדפדפן שתומך. בכל דפדפן אחר הקובץ לא עושה כלום */
if (supportsHtmlInCanvas()) {
    startFlyingGallery();
}
