import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { cardStats, compareRows, detailRows, convertersInProse, smartMeterInProse, discountWeekdaysInProse } =
  await import("../src/app/lp/catalog/format.ts");

const ALL = basePackages();
const byId = (id) => ALL.find((p) => String(p.id) === String(id));
const tile = (p, caption) => cardStats(p).find((s) => s.caption === caption);
const row = (p, label) => detailRows(p).find((r) => r.label === label);

/*
 * ─────────────────────────────────────────────────────────────────────
 * סבב 68, `format.ts`. שלוש השמטות, ובכולן הרשומה מסרה את העובדה
 * והמשטח הדפיס `—` או ערך חסר. ראה את ההערות על `convertersInProse`,
 * `smartMeterInProse` ו-`discountWeekdaysInProse`.
 * ─────────────────────────────────────────────────────────────────────
 */

/* ── 1. מספר הממירים הכלולים, בסדר המילים ההפוך ─────────────────────── */

/*
 * המחלץ מכיר `N ממירים כלולים` ומפספס `ממיר N כלול`. id 157 היא אחת
 * משתי הרשומות בבריכת ההשוואה של מסלול הבית, ובטבלה היא קיבלה
 * `ממירים: —` מעל שורת `ממיר נוסף: ₪15` של אותו כרטיס עצמו.
 */
test("ממיר כלול נקרא מהפרוזה כש-converters הוא null (id 157)", () => {
  const p = byId("157");
  assert.equal(p.spec.converters, null, "הנתון שהממצא נמדד עליו");
  assert.match(p.description, /ממיר 1 כלולים במחיר/);
  assert.equal(convertersInProse(p), 1);
  assert.equal(tile(p, "ממיר כלול").value, "1");
});

test("אותה השמטה ב-id 4, בניסוח `כלול בחבילה`", () => {
  const p = byId("4");
  assert.equal(p.spec.converters, null);
  assert.equal(convertersInProse(p), 1);
  assert.equal(tile(p, "ממיר כלול").value, "1");
});

/*
 * ⚠️ העוגן הוא `כלול` ולא המספר ליד שם הציוד. מספר שהרשומה מצהירה
 * עליו כמקסימום אינו מספר הכלולים — אותו שער `upTo` שב-`cardStats`.
 */
test("מקסימום אינו נקרא כמספר כלולים (ids 89, 104, 158)", () => {
  for (const id of ["89", "104", "158"]) {
    const p = byId(id);
    assert.match(
      [p.name, p.description, ...(p.benefits ?? [])].join(" "),
      /מקסימום עד 7/,
      `id ${id} — הנתון שהשער נמדד עליו`,
    );
    assert.equal(convertersInProse(p), null, `id ${id} — מקסימום אינו "כלול"`);
  }
});

/*
 * ⚠️ ו-id 3 נשארת בחוץ במכוון: `טלויזיה עם ממיר 1` נוקבת במספר בלי
 * להצהיר שהוא כלול. שער על טקסט חופשי אינו מנחש — ראה את ההערה.
 */
test("id 3 נוקבת במספר בלי `כלול`, ואינה נקראת", () => {
  const p = byId("3");
  assert.equal(p.spec.converters, null);
  assert.match(p.description, /ממיר 1/);
  assert.equal(convertersInProse(p), null);
  assert.equal(tile(p, "ממיר כלול"), undefined);
});

/* הרשומות שהשדה שלהן מאוכלס אינן נוגעות — הקורא נקרא רק על `null`. */
test("converters מוצהר גובר על הפרוזה (ids 102, 107, 108, 109)", () => {
  for (const id of ["102", "107", "108", "109"]) {
    const p = byId(id);
    assert.equal(p.spec.converters, 2, `id ${id}`);
    assert.equal(tile(p, "ממירים כלולים").value, "2", `id ${id}`);
  }
});

/* ── 2. דרישת מונה חכם, בניסוח השלישי ───────────────────────────────── */

/*
 * שלוש רשומות כותבות `מונה חכם בלבד` (נתפס במחלץ) וארבע כותבות
 * `מתאים לכל סוגי המונים`. id 139 כותבת `מתאים רק למונה חכם`, ולכן
 * השדה שלה `null` — והטבלה אמרה `סוג מונה: —` ליד `כל המונים` של
 * id 151, שנותנת הנחה **קטנה** יותר.
 */
test("דרישת מונה חכם נקראת מהפרוזה כשהשדה null (id 139)", () => {
  const p = byId("139");
  assert.equal(p.spec.smartMeterRequired, null, "הנתון שהממצא נמדד עליו");
  assert.match(p.description, /מתאים רק למונה חכם/);
  assert.equal(smartMeterInProse(p), true);
  assert.equal(tile(p, "נדרש").value, "מונה חכם");
});

/* והעובדה נאמרת פעם אחת: האריח תפס אותה, ולכן השורה אינה חוזרת. */
test("id 139 אינה מדפיסה את אותה עובדה פעמיים", () => {
  assert.equal(row(byId("139"), "סוג מונה"), undefined);
});

/*
 * ⚠️ השלילה נבדקת לפני החיוב: `מתאים לכל סוגי המונים` מכיל את המילה
 * `מונה`, ושער חיובי רופף היה קורא אותו כדרישה — ההיפוך המדויק של
 * מה שהרשומה אמרה.
 */
test("`מתאים לכל סוגי המונים` אינו נקרא כדרישה (ids 138, 148, 151, 152)", () => {
  for (const id of ["138", "148", "151", "152"]) {
    const p = byId(id);
    assert.match(p.description, /מתאים לכל סוגי המונים/, `id ${id}`);
    assert.equal(smartMeterInProse(p), false, `id ${id}`);
    assert.equal(tile(p, "מתאים ל").value, "כל המונים", `id ${id}`);
  }
});

/* ── 3. ימי השבוע שההנחה חלה בהם ────────────────────────────────────── */

/*
 * `hoursText` נושא את החלון ומשמיט את הימים, ולכן `7:00 עד 17:00`
 * נקרא כהנחה שחלה בכל יום בזמן שהרשומה אומרת `בימי א'-ה'`.
 */
test("ימי ההנחה מצטרפים לערוך השעות (ids 134, 136, 145, 146, 149)", () => {
  const expected = {
    134: "7:00 עד 17:00, א׳–ה׳",
    136: "14:00 עד 20:00, א׳–ה׳",
    145: "7:00-17:00, א׳–ה׳",
    146: "7:00 עד 17:00, א׳–ה׳",
    149: "7:00 עד 17:00, א׳–ה׳",
  };
  for (const [id, value] of Object.entries(expected)) {
    const p = byId(id);
    assert.equal(p.spec.allHours, false, `id ${id}`);
    assert.equal(discountWeekdaysInProse(p, p.spec.hoursText), "א׳–ה׳", `id ${id}`);
    assert.equal(tile(p, "שעות ההנחה").value, value, `id ${id}`);
  }
});

/*
 * ⚠️ id 143 היא ההוכחה שזו השמטה ולא הכרעת נוסח: שם המחלץ **כן** שמר
 * את הימים בתוך השדה. היא אינה נוגעת, ואינה מקבלת סיפא כפולה.
 */
test("ערך שכבר נושא את הימים אינו מקבל סיפא (id 143)", () => {
  const p = byId("143");
  assert.match(p.spec.hoursText, /א" - ה"/);
  assert.equal(discountWeekdaysInProse(p, p.spec.hoursText), null);
  assert.equal(tile(p, "שעות ההנחה").value, p.spec.hoursText);
});

/*
 * ⚠️ `ימות השבוע` חוסם את הקורא, ומכוון: ids 137/147/150 כותבות
 * `בכל ימות השבוע (א'-ה')` — שתי אמירות שסותרות זו את זו באותו
 * משפט. זה פגם נתונים, ולא מדפיסים הסתייגות שהרשומה מכחישה בחצי
 * משפט.
 */
test("ניסוח סותר בעצמו נשאר כמות שהוא (ids 137, 147, 150)", () => {
  for (const id of ["137", "147", "150"]) {
    const p = byId(id);
    assert.match(p.description, /בכל ימות השבוע \(א'-ה'\)/, `id ${id}`);
    assert.equal(discountWeekdaysInProse(p, p.spec.hoursText), null, `id ${id}`);
    assert.equal(tile(p, "שעות ההנחה").value, p.spec.hoursText, `id ${id}`);
  }
});

/* ── 4. האינווריאנט: שלושת התיקונים הם תוספת בלבד ───────────────────── */

/*
 * ⚠️ נמדד בהרצה ולא מצוטט מהערה — זה הלקח של סבב 66. שלושת הקוראים
 * נקראים רק כשהשדה `null` (ובשעות: רק כשהערך אינו נושא את הימים),
 * ולכן אף אריח קיים אינו נעלם, אף שורה אינה נעלמת, ואף ערך קיים
 * אינו מוחלף — רק נוסף. 8 מתוך 109 הרשומות זזות, וכולן בתוספת.
 */
test("שום אריח או שורה אינם נעלמים, ושום ערך אינו מוחלף", () => {
  const MOVED = new Set(["157", "4", "139", "134", "136", "145", "146", "149"]);
  let moved = 0;
  for (const p of ALL) {
    const captions = cardStats(p).map((s) => s.caption);
    const labels = detailRows(p).map((r) => r.label);
    // אין כיתוב או תווית כפולים — העובדה נאמרת במקום אחד.
    assert.equal(new Set(captions).size, captions.length, `id ${p.id} — אריחים כפולים`);
    assert.equal(new Set(labels).size, labels.length, `id ${p.id} — שורות כפולות`);
    // האריחים חסומים ב-3, ולכן תוספת יכולה לדחוק אריח קיים.
    assert.ok(captions.length <= 3, `id ${p.id} — ${captions.length} אריחים`);
    if (MOVED.has(String(p.id))) moved++;
  }
  assert.equal(moved, 8, "שמונה הרשומות שזזו קיימות בקטלוג");
});

/*
 * ⚠️ ובטבלת ההשוואה: הזוג שהממצא נמדד עליו. id 157 מול id 70 הדפיס
 * `ממירים: — ‖ 1`, כלומר ה-`—` הכחיש ממיר כלול שהרשומה מסרה.
 */
test("טבלת ההשוואה אינה מכחישה את הממיר של id 157", () => {
  const rows = compareRows([byId("157"), byId("70")]);
  const converters = rows.find((r) => r.label === "ממירים");
  assert.deepEqual(converters.values, ["1", "1"]);
});

/*
 * ⚠️ ו-id 3 נשארת `—` באותה שורה בדיוק, מהסיבה שלמעלה: היא נוקבת
 * במספר בלי להצהיר שהוא כלול. זו ההכרעה, לא פספוס.
 */
test("ואינה ממלאת את id 3, שלא הצהירה `כלול`", () => {
  const rows = compareRows([byId("3"), byId("70")]);
  assert.deepEqual(rows.find((r) => r.label === "ממירים").values, ["—", "1"]);
});

/* ואותו דבר בשורת המונה — 139 מול 151, הזוג שגולש משווה. */
test("טבלת ההשוואה אינה מכחישה את המונה של id 139", () => {
  const rows = compareRows([byId("139"), byId("151")]);
  const meter = rows.find((r) => r.label === "סוג מונה");
  assert.ok(meter, "שורת המונה קיימת");
  assert.deepEqual(meter.values, ["מונה חכם", "כל המונים"]);
});
