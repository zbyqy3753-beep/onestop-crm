/**
 * סבב 80 — שתי הערות שהבטיחו התנהגות שהקוד אינו מבצע.
 *
 * זו אותה מחלקה שסבב 79 מתעד: טענה שמקובעת בהערה (או בבדיקה) ואינה
 * נכונה לגבי הקוד או הנתון. שום מספר לא זז כאן — התיקון הוא בניסוח
 * ההערה, והבדיקה היא מה שמחזיק אותו מלהתיישן שוב.
 *
 * 1. `SavingsCalculator.tsx` הצהירה ש"המנוע מגדר את מספר הקווים
 *    ל-`MAX_LINES` ומחשב עליו", ושלכן המסך מדפיס את `saving.lines`.
 *    `savings.ts` מתעד את ההפך במפורש: `MAX_LINES` מגדר את **חיפוש
 *    המדרגה** בלבד (`tierLines`), ולא את `lines` שמוחזר ולא את מכפיל
 *    העלות. התרחיש שההערה תיארה ("לפי 20 קווים מעל חיסכון שחושב על
 *    10") הוא בדיוק ההיפוך של מה שקורה.
 *
 * 2. `promoNoteRises` מנתה את id 92 בין הרשומות ש"מוסרות מספר נמוך
 *    מ-`price` או שווה לו". `price` שם הוא 109 והנוסח הוא "לאחר שנה
 *    119 ₪ לחודש + 10 ₪ נתב": 119 **גבוה**, וה-`every` נסגר על ה-10
 *    של הנתב. ההבחנה היא מה שהשער עושה בפועל.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { computeSaving, MAX_LINES } = await import("../src/app/lp/catalog/savings.ts");
const { promoNoteRises } = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));

test("`saving.lines` אינו מגודר מלמעלה — הוא הכמות שנמסרה", () => {
  for (const units of [MAX_LINES, MAX_LINES + 1, 20]) {
    const s = computeSaving(PKGS, "cellular", units, 1000);
    assert.equal(s.lines, units, `units=${units}`);
  }
  // והעלות מוכפלת באותו מספר: 1000 − 29.9×20 = 402.
  const s = computeSaving(PKGS, "cellular", 20, 1000);
  assert.equal(s.pick.id, "117");
  assert.equal(s.perLine, 29.9);
  assert.equal(s.monthly, 402);
  assert.equal(s.yearly, 402 * 12);
});

test("`saving.lines` כן מגודר מלמטה — זה הגידור היחיד", () => {
  for (const [units, expected] of [
    [0, 1],
    [-2, 1],
    [2.5, 2],
    [3.5, 3],
  ]) {
    assert.equal(computeSaving(PKGS, "cellular", units, 1000).lines, expected, `units=${units}`);
  }
});

test("id 92 נסגרת על חיוב הנתב, לא על מספר נמוך מהמחיר", () => {
  const p = byId("92");
  assert.ok(p, "id 92 קיימת בקטלוג");
  assert.equal(p.price, 109);
  const note = "לאחר שנה 119 ₪ לחודש + 10 ₪ נתב";
  assert.equal(p.priceAfterPromoNote, note);
  // 119 גבוה מ-109; מה שסוגר את השער הוא ה-10.
  assert.equal(promoNoteRises(p, note), false);
  assert.equal(promoNoteRises(p, "לאחר שנה 119 ₪ לחודש"), true);
});

test("שלוש האחרות כן מוסרות מספר שאינו גבוה מהמחיר", () => {
  for (const id of ["85", "108", "109"]) {
    const p = byId(id);
    const nums = (p.priceAfterPromoNote.match(/\d[\d,]*(?:\.\d+)?/g) || []).map(Number);
    assert.ok(
      nums.some((n) => n >= 10 && n <= p.price),
      `id ${id}: ${JSON.stringify(nums)} מול price ${p.price}`,
    );
    assert.equal(promoNoteRises(p, p.priceAfterPromoNote), false);
  }
});
