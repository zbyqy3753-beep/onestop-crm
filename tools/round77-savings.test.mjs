/**
 * סבב 77 — ה"א הידיעה, `על סך`, צורת הנסמך, ומספר שבשם שהסתיר הצהרה.
 *
 * ארבעת הראשונים הם אותה מחלקה שחוזרת בקובץ: שער שמכיר הצהרה בצורה
 * אחת ומפספס את שכנתה. החמישי שונה — שם לא הנוסח היה חסר אלא
 * **הסריקה**: `headlineIsLineTierPrice` חיפשה מחיר, מרווח של עד 20
 * תווים, ואז כמות קווים — והמרווח בלע כל טקסט, ולכן הסריקה הגלובלית
 * נתפסה על המספר הראשון שבדרך. `gateText` פותח ב-`logicName`, ולכן
 * המספר הראשון הוא כמעט תמיד מספר שבתוך **שם** החבילה
 * (`wecom300GB 5G`): הוא נלכד, לא התאים לכותרת, והשער החזיר `false`
 * על רשומה שמצהירה במפורש שהמחיר שלה הוא מדרגת שלושה קווים.
 *
 * 1. `דמי השימוש` / `התשלום החודשי` — ה"א הידיעה על שם העמלה.
 * 2. `על סך` ו-`על סך של` — המחבר שהקטלוג מעדיף (ids 23, 27, 92,
 *    102, 107, 108, 109), לצד `בסך` ו-`ע״ס` שהיו ברשימה.
 * 3. `3 הקווים` / `לשלושת הקווים` — ה"א הידיעה בין הכמות ליחידה,
 *    וצורת הנסמך. הקטלוג כותב את שתיהן יחד ב-id 27.
 * 4. `למצטרפים ל-3 קווים` — מקף אחרי הלמ״ד.
 * 5. מספר שבשם שמסתיר את הצהרת מדרגת הקווים.
 *
 * ⚠️ רדום על הקטלוג של היום, ונמדד: `monthlySurchargePerLine` 4
 * רשומות, `requiresMultipleLines` 12, `phoneLineCostsExtra` 7 —
 * אפס תוספות ואפס הסרות. הבריכה נשארה 11 סלולר / 2 בית, וכל 180
 * הבחירות (שני מסלולים × 1..10 קווים × תשעה סכומים) זהות, כולל
 * `perLine` ו-`yearly`. אלה שערים לרענון הבא.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { monthlySurchargePerLine, requiresMultipleLines, isComparable, computeSaving } = await import(
  "../src/app/lp/catalog/savings.ts"
);

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));

/** שיבוט של id 121 — הנבחרת בקו בודד — בלי שאר הטקסט של הרשומה. */
const clone = (text, extra = {}) => ({
  ...byId(121),
  description: text,
  benefits: [],
  priceAfterPromoNote: null,
  ...extra,
});

/** זוגות `[נוסח שהשער תמיד הכיר, הנוסח השכן שחמק]`. */
const SURCHARGE_PAIRS = [
  ['דמי שימוש בסך של 8 ש"ח לחודש לכל קו', 'דמי השימוש בסך של 8 ש"ח לחודש לכל קו'],
  ['דמי שימוש בסך של 8 ש"ח לחודש לכל קו', 'דמי השכירות בסך של 8 ש"ח לחודש לכל קו'],
  ['תשלום חודשי בסך 8 ש"ח לכל קו', 'התשלום החודשי בסך 8 ש"ח לכל קו'],
  ['תשלום חודשי בסך 8 ש"ח לכל קו', 'תשלום חודשי על סך 8 ש"ח לכל קו'],
  ['תשלום חודשי בסך 8 ש"ח לכל קו', 'החיוב החודשי על סך של 8 ש"ח לכל קו'],
  ['תוספת בסך 8 ש"ח לחודש לכל קו', 'תוספת על סך של 8 ש"ח לחודש לכל קו'],
];

/**
 * זוגות לקוראי כמות-הקווים. המחיר בכל המשפטים הוא 34 — הכותרת של
 * id 121 — כי `headlineIsLineTierPrice` פוסל רק כשהמספר שבהצהרה הוא
 * המספר שמתפרסם.
 */
const LINE_TIER_PAIRS = [
  ['34 ש"ח לשלושה קווים', '34 ש"ח לשלושת הקווים'],
  ['34 ש"ח ל-3 קווים', '34 ש"ח ל-3 הקווים'],
  ["3 קווים ב 34", "3 הקווים ב 34"],
  ["שלושה קווים ב 34", "שלושת הקווים ב 34"],
  ["למצטרפים 3 קווים", "למצטרפים ל-3 קווים"],
  ["למצטרפים 3 קווים", "למצטרפים ל-3 הקווים"],
];

test("תוספת חודשית לקו נתפסת גם עם ה״א הידיעה וגם עם המחבר `על סך`", () => {
  for (const [known, neighbour] of SURCHARGE_PAIRS) {
    assert.equal(monthlySurchargePerLine(clone(known)), true, `נוסח מוכר: ${known}`);
    assert.equal(monthlySurchargePerLine(clone(neighbour)), true, `נוסח שכן: ${neighbour}`);
  }
});

test("מדרגת כמות נתפסת גם עם ה״א הידיעה, בנסמך, ועם מקף אחרי הלמ״ד", () => {
  for (const [known, neighbour] of LINE_TIER_PAIRS) {
    assert.equal(requiresMultipleLines(clone(known)), true, `נוסח מוכר: ${known}`);
    assert.equal(requiresMultipleLines(clone(neighbour)), true, `נוסח שכן: ${neighbour}`);
  }
});

test("מספר שבשם החבילה אינו מסתיר את הצהרת מדרגת הקווים", () => {
  /*
   * הרשומה נקראת `wecom300GB 5G`, וההצהרה `34 ש״ח ל-3 קווים` יושבת
   * אחריה. לפני התיקון ההתאמה היחידה לכדה את `300` מתוך השם, ולכן
   * `headline.has(300)` נכשל והשער פתח את הבריכה לרשומה שמוכרת את
   * ₪34 כמחיר של שלושה קווים.
   */
  const named = clone('34 ש"ח ל-3 קווים');
  assert.equal(String(named.name).includes("300"), true, "השם חייב לשאת מספר");
  assert.equal(requiresMultipleLines(named), true);

  /** ובלי מספר בשם — אותה תשובה, כלומר השם אינו מה שמכריע. */
  assert.equal(requiresMultipleLines(clone('34 ש"ח ל-3 קווים', { name: "חבילה" })), true);
});

test("הנוסח השכן מוציא את החבילה מהבריכה, כמו התאום שלו", () => {
  for (const [, neighbour] of SURCHARGE_PAIRS) {
    const cheap = clone(neighbour, { price: 25 });
    assert.equal(isComparable(cheap, "cellular"), false, neighbour);

    /* ובלי השער היא הייתה הנבחרת, ומכריזה ₪3,300 במקום ₪3,180. */
    const pool = [...PKGS.filter((p) => String(p.id) !== "121"), cheap];
    const saving = computeSaving(pool, "cellular", 1, 300);
    assert.equal(String(saving.pick.id), "116", neighbour);
    assert.equal(saving.yearly, 3180, neighbour);
  }
});

test("`חמישת` נשאר בחוץ — זו צורה שגויה, ו-`חמשת` היא הנכונה", () => {
  assert.equal(requiresMultipleLines(clone("חמשת הקווים ב 34")), true);
  assert.equal(requiresMultipleLines(clone("חמישת הקווים ב 34")), false);
});

test("הבריכה לא זזה: אותן 11 חבילות סלולר ואותן 2 חבילות בית", () => {
  assert.deepEqual(
    PKGS.filter((p) => isComparable(p, "cellular")).map((p) => String(p.id)),
    ["91", "65", "66", "90", "93", "116", "117", "121", "25", "30", "35"],
  );
  assert.deepEqual(
    PKGS.filter((p) => isComparable(p, "home")).map((p) => String(p.id)),
    ["157", "3"],
  );
});

test("אפס התאמות חדשות על הקטלוג: 4 תוספות לקו ו-12 מדרגות כמות", () => {
  assert.equal(PKGS.filter((p) => monthlySurchargePerLine(p)).length, 4);
  assert.equal(PKGS.filter((p) => requiresMultipleLines(p)).length, 12);
});

test("הבחירה בקו בודד ובארבעה קווים לא זזה", () => {
  const one = computeSaving(PKGS, "cellular", 1, 300);
  assert.equal(String(one.pick.id), "121");
  assert.equal(one.perLine, 34);
  assert.equal(one.yearly, 3192);

  const four = computeSaving(PKGS, "cellular", 4, 300);
  assert.equal(String(four.pick.id), "117");
  assert.equal(four.perLine, 29.9);

  const home = computeSaving(PKGS, "home", 1, 300);
  assert.equal(String(home.pick.id), "157");
  assert.equal(home.perLine, 149);
});
