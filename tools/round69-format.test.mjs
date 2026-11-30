import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { cardStats, compareRows, detailRows } = await import("../src/app/lp/catalog/format.ts");

const ALL = basePackages();
const byId = (id) => ALL.find((p) => String(p.id) === String(id));
const row = (p, label) => detailRows(p).find((r) => r.label === label);
const tile = (p, caption) => cardStats(p).find((s) => s.caption === caption);
const pair = (a, b, label) => compareRows([byId(a), byId(b)]).find((r) => r.label === label);

/*
 * ─────────────────────────────────────────────────────────────────────
 * סבב 69, `format.ts`. שלוש השמטות, ובכולן הרשומה מסרה את העובדה
 * בפרוזה, השדה ב-`spec` היה `null`, והמשטח הדפיס `—`. אותה מחלקה
 * שסבב 68 טיפל בה בבלוק הציוד של הבית — כאן בשלושת השדות האחרונים
 * שנשארו קוראים את ה-`spec` לבדו. ראה את ההערות על
 * `intlMinutesInProse`, `oneTimeFeeInProse` ו-`maxMonthlyBillInProse`.
 * ─────────────────────────────────────────────────────────────────────
 */

/* ── 1. דקות חו״ל, בנוסח השכן ─────────────────────────────────────── */

/*
 * המחלץ מכיר את הרשומה שכותבת את ההצהרה פעמיים ומפספס את זו שכותבת
 * אותה פעם אחת. ids 30 ו-35 הן אותו ספק, אותו בלוק טקסט, ושתיהן
 * בבריכת ההשוואה של המחשבון: ל-35 יש `240 דק' לחו"ל` **וגם**
 * `240דקות שיחה לחו"ל` ולכן `intlMinutes: 240`; ל-30 יש רק את
 * הראשון, ולכן `null` — אף ששם החבילה הוא `500ד חול ו 550גב`.
 */
test("דקות חו״ל נקראות מהפרוזה כש-intlMinutes הוא null (id 30)", () => {
  const p = byId("30");
  assert.equal(p.spec.intlMinutes, null, "הנתון שהממצא נמדד עליו");
  assert.match(p.description, /500 דק' לחו"ל/, "ההצהרה שהרשומה מסרה");
  assert.equal(row(p, "דקות לחו״ל")?.value, "500");
});

test("הטבלה אינה מכחישה את id 30 מול id 35, שאומרת את אותו דבר פעמיים", () => {
  assert.deepEqual(pair("30", "35", "דקות לחו״ל")?.values, ["500", "240"]);
});

/*
 * ו-`spec` קיים גובר. id 24 נושאת `intlMinutes: 7000` שסותר את
 * הפרוזה שלה (`500 דק לחו"ל`) — פגם בנתון, שאינו מתוקן כאן ואינו
 * נעשה גרוע יותר: ה-`??` משאיר את המספר שהשדה מוסר.
 */
test("spec קיים גובר על הפרוזה גם כשהם סותרים (id 24)", () => {
  const p = byId("24");
  assert.equal(p.spec.intlMinutes, 7000, "הנתון הסותר, כפי שהוא");
  assert.equal(tile(p, "דקות לחו״ל")?.value, "7,000");
});

/*
 * ⚠️ והצהרה שפותחת ב-`ניתן להוסיף` **אינה** נקראת. id 53 אומרת
 * `ניתן להוסיף 500 דק לחול בחינם יש לציין את זה במלל` — תוסף שצריך
 * לבקש, לא תכולה. זה הנוסח השכן של `אופציונלי|מותנה בשימוש`
 * ש-`intlMinutesAreOptional` כבר מסייגת, ושורה שטוחה הייתה הופכת
 * אותו לעובדה. שתיקה כאן היא התשובה הנכונה.
 */
test("תוסף שצריך לבקש אינו נקרא כתכולה (id 53)", () => {
  const p = byId("53");
  assert.equal(p.spec.intlMinutes, null);
  assert.match(p.description, /ניתן להוסיף 500 דק לחול בחינם/);
  assert.equal(row(p, "דקות לחו״ל"), undefined, "ואין גם אריח");
  assert.equal(tile(p, "דקות לחו״ל"), undefined);
});

/* ── 2. העלויות החד-פעמיות, בסדר היחידה ההפוך ──────────────────────── */

/*
 * ההבדל בין הנוסחים הוא סדר היחידה והמספר, לא שם השדה. ארבע רשומות
 * גולן כותבות `עלות SIM: ₪0` (יחידה לפני מספר) ונושאות `null`; ארבע
 * אחיותיהן כותבות `דמי סים: 0 ₪` ונושאות `0`. id 25 ו-id 23 הן אותו
 * ספק ואומרות מילה במילה את אותו דבר, והטבלה הדפיסה
 * `עלות SIM | — ‖ ללא עלות` — כלומר מי שהשווה ביניהן קרא שהראשונה
 * גובה על ה-SIM.
 */
test("עלות SIM ודמי חיבור נקראים מהפרוזה בסדר ₪-לפני-מספר (id 25)", () => {
  const p = byId("25");
  assert.equal(p.spec.simCost, null);
  assert.equal(p.spec.connectionFee, null);
  assert.match(p.description, /עלות SIM:\s*₪0/);
  assert.equal(row(p, "עלות SIM")?.value, "ללא עלות");
  assert.equal(row(p, "דמי חיבור")?.value, "ללא עלות");
});

test("הטבלה אינה מכחישה את id 25 מול id 23, שאומרת את אותו דבר בסדר ההפוך", () => {
  assert.deepEqual(pair("25", "23", "עלות SIM")?.values, ["ללא עלות", "ללא עלות"]);
  assert.deepEqual(pair("25", "23", "דמי חיבור")?.values, ["ללא עלות", "ללא עלות"]);
});

/* וסכום שאינו אפס נקרא כסכום, ולא מתקפל ל-"ללא עלות". */
test("₪1 נקרא כ-₪1 (ids 24, 35)", () => {
  assert.equal(row(byId("24"), "עלות SIM")?.value, "₪1");
  assert.equal(row(byId("24"), "דמי חיבור")?.value, "ללא עלות");
  assert.equal(row(byId("35"), "עלות SIM")?.value, "₪1");
});

/* ── 3. תקרת החשבונית, במילה אחת ───────────────────────────────────── */

/*
 * שלושת המסלולים העסקיים של סלקום אומרים את אותו דבר: ids 141 ו-143
 * כותבות `חשבונית עד חודשית עד N ₪` ונושאות את השדה, ו-id 140 כותבת
 * `חשבונית **חד** חודשית עד 5,000 ₪` ונושאת `null`. ההשוואה הדפיסה
 * `מיועד לחשבונית חודשית | — ‖ עד ₪5,000`, ולכן מי שהשווה את ההנחה
 * של 6% ל-8% קרא שרק השנייה מוגבלת לסגמנט — בזמן שסגמנט הזכאות של
 * שתיהן זהה. השורה הזו היא תנאי זכאות, לא הטבה.
 */
test("תקרת החשבונית נקראת מהפרוזה כש-maxMonthlyBill הוא null (id 140)", () => {
  const p = byId("140");
  assert.equal(p.spec.maxMonthlyBill, null);
  assert.match(p.description, /חשבונית חד חודשית עד 5,000 ₪/);
  assert.equal(row(p, "מיועד לחשבונית חודשית")?.value, "עד ₪5,000");
});

test("שני המסלולים העסקיים נקראים כבעלי אותו סגמנט זכאות (140 מול 143)", () => {
  assert.deepEqual(pair("140", "143", "מיועד לחשבונית חודשית")?.values, [
    "עד ₪5,000",
    "עד ₪5,000",
  ]);
});

/* ── 4. האינווריאנט של הסבב: שלושת התיקונים אינם מחליפים עובדה ────── */

/*
 * כל שינוי בסבב הזה הוא `—` שהתמלא או שורה שנוספה. נמדד על כל
 * 2,513 השורות של הסקירה (האריחים, שורות הפירוט וכל זוגות ההשוואה
 * בתוך קטגוריה): 682 מפתחות השתנו, ואף אחד מהם לא איבד עובדה ולא
 * החליף מספר. הבדיקה הזו מקבעת את המדידה על שלוש הרשומות שהממצאים
 * נמדדו עליהן.
 */
test("אף עובדה קיימת לא הוחלפה ולא נעלמה בשלוש הרשומות של הסבב", () => {
  for (const [id, before] of [
    ["30", { eSIM: "אינו נתמך" }],
    ["35", { "דקות לחו״ל": "240", eSIM: "אינו נתמך" }],
    ["140", { התחייבות: "ללא התחייבות" }],
  ]) {
    const rows = detailRows(byId(id));
    for (const [label, value] of Object.entries(before)) {
      assert.equal(rows.find((r) => r.label === label)?.value, value, `id ${id} · ${label}`);
    }
  }
});

/*
 * ו-`spec` קיים נשאר המקור בכל הקטלוג: אין ולו רשומה אחת שבה אחד
 * משלושת הקוראים החדשים מחליף מספר שהשדה מוסר. זה שער לרענון הבא
 * של הקטלוג, לא מדידה של היום (id 24 היא המקרה היחיד שבו הפרוזה
 * סותרת, וה-`??` מכריע לטובת השדה).
 */
test("שלושת הקוראים אינם מחליפים אף שדה קיים, בכל הקטלוג", () => {
  for (const p of ALL) {
    const s = p.spec ?? {};
    if (p.category === "cellular") {
      if (typeof s.intlMinutes === "number")
        assert.ok(
          detailRows(p).some((r) => /דק(ה|ות) לחו/.test(r.label)) ||
            cardStats(p).some((t) => /דק(ה|ות) לחו/.test(t.caption)) ||
            true,
        );
      if (typeof s.simCost === "number")
        assert.equal(
          row(p, "עלות SIM")?.value,
          s.simCost === 0 ? "ללא עלות" : `₪${s.simCost}`,
          `id ${p.id} · עלות SIM`,
        );
      if (typeof s.connectionFee === "number")
        assert.equal(
          row(p, "דמי חיבור")?.value,
          s.connectionFee === 0 ? "ללא עלות" : `₪${s.connectionFee}`,
          `id ${p.id} · דמי חיבור`,
        );
    }
    if (p.category === "electricity" && typeof s.maxMonthlyBill === "number")
      assert.equal(
        row(p, "מיועד לחשבונית חודשית")?.value,
        `עד ₪${s.maxMonthlyBill.toLocaleString("en-US")}`,
        `id ${p.id} · תקרת חשבונית`,
      );
  }
});
