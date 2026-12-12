/**
 * סבב 78 — חמישה שערים ב-`savings.ts`, כולם אותה מחלקה: שער שמכיר
 * הצהרה בצורה אחת ומפספס את הצורה השכנה.
 *
 * 1. `tierCapsAt` — ה"א הידיעה בין הכמות ליחידה (`עד 3 הקווים`)
 *    וצורת הנסמך (`עד שלושת הקווים`). שלושת השערים האחיים בקובץ
 *    (`REQUIRES_MULTIPLE_LINES`, `headlineIsLineTierPrice`,
 *    `PRICED_BY_LINE_COUNT`) כבר כותבים `ה?(?:קווים|מנויים|מנווים)`;
 *    זה היה העותק היחיד שלא קיבל את התיקון. כיוון הכשל: **ניפוח** —
 *    מדרגת-תקרה שמוחלת על כמות שהרשומה לא תמחרה.
 * 2. `PER_LINE_UNIT` — `כל רשומה` החשופה, בזמן ש-`קו` ו-`מנוי` נושאים
 *    את שלוש הצורות. `רשומה` היא היחידה שהשער **נכתב בשבילה**.
 * 3. `ADDON_PAID_THEN_FREE` — `בתשלום`, מילה שהיא טריגר בשלושת
 *    השערים האחרים באותו קובץ וחיה בקטלוג (id 37).
 * 4. `ROUTER_PRICED_SEPARATELY` — אסימטריה **בתוך** אותו שער:
 *    החלופה שמעל כותבת `ב?תוספת` ודווקא הכיוון הזה דרש ב' ליטרלית.
 * 5. `PROSE_FLOOR` — `ומעל` ו-`והלאה` לצד `ומעלה|ויותר|ואילך`.
 *    שתיהן חיות בקטלוג (ids 53, 17), והכיוון הוא **היפוך** של שאר
 *    השערים כאן: בלעדיהן מדרגת צריכה נקראת כמחיר התוכנית, והשער
 *    מוציא מהבריכה רשומה בריאה.
 *
 * ⚠️ **אפס תזוזה נמדדה בכל החמישה.** הבריכה נשארה 11 סלולר
 * (116, 117, 121, 25, 30, 35, 65, 66, 90, 91, 93) ו-2 בית (157, 3);
 * כל 180 הבחירות (שני מסלולים × 1..10 קווים × תשעה סכומים) זהות,
 * כולל `monthly`, `yearly`, `perLine` ו-`worthwhile`; ועשרת השערים
 * המיוצאים מחזירים בדיוק את אותן קבוצות. אלה שערים לרענון הבא.
 *
 * ⚠️ ובסעיף 4 החלון קיבל גידור שלא היה בו: הוא אינו חוצה **סוגריים**.
 * בלי זה הקבוצה גדלה ל-id 123 החיה — "מגדיל טווח לנחושת – 4 חודשים
 * חינם, לאחר מכן תוספת של 15 ₪ (למי שלא לקח ראוטר)" — שם ₪15 הם של
 * מגדיל הטווח והנתב הוא **תנאי זכאות** בתוך סוגר. זו בדיוק ההסתייגות
 * שמוצמדת לחבילה שהתנאי אינו חל עליה: הכיוון שמרני, הנימוק שקרי.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const {
  tierCapsAt,
  monthlySurchargePerLine,
  addonFreeThenPaid,
  routerPricedSeparately,
  proseFloorsAt,
  isComparable,
  computeSaving,
} = await import("../src/app/lp/catalog/savings.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));
/** שיבוט נקי — רק הטקסט שנבדק, בלי שאר הפרוזה של הרשומה. */
const say = (base, text, extra = {}) => ({
  ...base,
  name: "x",
  description: text,
  benefits: "",
  notes: "",
  ...extra,
});

test("tierCapsAt: ה״א הידיעה וצורת הנסמך הן אותה הצהרה", () => {
  const base = byId("121");
  const caps = (text, lines) =>
    tierCapsAt(say(base, text, { spec: { ...base.spec, lineTiers: [{ lines: 3, price: 29 }] } }), lines);
  for (const text of [
    "עד 3 קווים – 29 ₪ לקו",
    "עד 3 הקווים – 29 ₪ לקו",
    "עד שלושת הקווים – 29 ₪ לקו",
    "עד שלושה קווים – 29 ₪ לקו",
    "עד 3 מנויים כולל - 29 ₪ למנוי",
    "עד 3 המנויים כולל - 29 ₪ למנוי",
  ]) {
    assert.equal(caps(text, 3), true, text);
  }
  // והכמות שמעל התקרה אינה תקרה.
  assert.equal(caps("עד שלושת הקווים – 29 ₪ לקו", 5), false);
});

test("tierCapsAt: ספרה מתוך מספר עם מפריד אלפים אינה כמות קווים", () => {
  // האינווריאנט שההערה על `[\d.,]` מתעדת — נשמר אחרי התיקון.
  const base = byId("121");
  const caps = (text, lines) => tierCapsAt(say(base, text), lines);
  assert.equal(caps("עד 5,000 יחידות שימוש", 5), false);
  assert.equal(caps("עד 2,500 GB", 2), false);
});

test("PER_LINE_UNIT: שלוש הצורות לכל יחידה", () => {
  const base = byId("121");
  const pre = 'עלות הו"ק 40 ₪ , תשלום חודשי 8 שקלים ';
  for (const unit of ["לרשומה", "לכל רשומה", "כל רשומה", "לקו", "לכל קו", "כל קו", "לכל מנוי", "כל מנוי"]) {
    assert.equal(monthlySurchargePerLine(say(base, pre + unit)), true, unit);
  }
  // והקבוצה על הקטלוג החי לא זזה: `כל רשומה` החשופה אינה כתובה בו.
  const live = PKGS.filter((p) => monthlySurchargePerLine(p)).map((p) => String(p.id)).sort();
  assert.deepEqual(live, ["10", "11", "42", "7"]);
});

test("ADDON_PAID_THEN_FREE: `בתשלום` לצד `בעלות`", () => {
  const base = byId("121");
  const tail = ' 7.90 ש"ח (הטבה של חודש ראשון ללא עלות)';
  for (const trigger of ["בעלות", "עלות", "בתוספת", "בתשלום", "בתשלום של", "תמורת"]) {
    assert.equal(addonFreeThenPaid(say(base, `שירות Cyber - ${trigger}${tail}`)), true, trigger);
  }
  // ⚠️ הקבוצה על הקטלוג החי נמדדה ולא זזה — id 37 כותבת
  // `בתשלום של 150 ₪` אבל בלי `חינם`/`ללא עלות` בחלון שאחריו.
  const live = PKGS.filter((p) => addonFreeThenPaid(p)).map((p) => String(p.id)).sort();
  assert.ok(live.includes("54"), "id 54 היא הרשומה שהחלופה נכתבה סביבה");
  assert.ok(!live.includes("37"), "id 37 אינה נכנסת: אין הצהרת חינם בחלון");
});

test("ROUTER_PRICED_SEPARATELY: שני הכיוונים, שתי צורות `תוספת`", () => {
  const base = byId("157");
  const router = (text) => routerPricedSeparately(say(base, text));
  assert.equal(router("ראוטר בתוספת 15 ₪ לחודש"), true);
  assert.equal(router("ראוטר תוספת של 15 ₪"), true);
  assert.equal(router("בתוספת 15 ₪ לחודש עבור הראוטר"), true);
  // הצורה שהייתה חסרה: סכום לפני הציוד, בלי ב' ליטרלית.
  assert.equal(router("תוספת של 15 ₪ לחודש עבור הראוטר"), true);
});

test("ROUTER_PRICED_SEPARATELY: נתב בתוך סוגר הוא תנאי ולא חיוב", () => {
  const base = byId("157");
  // id 123 מילה במילה — ₪15 הם של מגדיל הטווח.
  const text = "מגדיל טווח לנחושת – 4 חודשים חינם, לאחר מכן תוספת של 15 ₪ (למי שלא לקח ראוטר)";
  assert.equal(routerPricedSeparately(say(base, text)), false);
  assert.equal(routerPricedSeparately(byId("123")), false, "id 123 החיה");
  const live = PKGS.filter((p) => routerPricedSeparately(p)).map((p) => String(p.id)).sort();
  assert.deepEqual(live, ["102", "104", "107", "108", "109", "114", "124", "158", "85", "92"]);
});

test("PROSE_FLOOR: חמישה סימני רצפה, לא שלושה", () => {
  const base = byId("121");
  // משפט הצריכה של id 135 — מדרגת צריכה ולא מחיר התוכנית.
  const floors = (sign) => proseFloorsAt(say(base, `גובה הנחה 5% - בצריכה חודשית מ-34 ₪ ${sign} עד 10% הנחה`), 34);
  for (const sign of ["ומעלה", "ומעל", "ויותר", "ואילך", "והלאה"]) {
    assert.equal(floors(sign), false, sign);
  }
  // ובלי סימן רצפה — הסכום הוא כן רצפת מחיר, והכיוון נשמר.
  assert.equal(proseFloorsAt(say(base, "המחיר מ-34 ₪ לחודש"), 34), true);
});

test("הבריכה והבחירות לא זזו", () => {
  const pool = (track) =>
    PKGS.filter((p) => isComparable(p, track))
      .map((p) => String(p.id))
      .sort();
  assert.deepEqual(pool("cellular"), ["116", "117", "121", "25", "30", "35", "65", "66", "90", "91", "93"]);
  assert.deepEqual(pool("home"), ["157", "3"]);
  // שלוש הבחירות שכל סבב מודד: קו בודד, שני קווים, ובית.
  assert.equal(computeSaving(PKGS, "cellular", 1, 100).pick.id, "121");
  assert.equal(computeSaving(PKGS, "cellular", 2, 100).pick.id, "117");
  assert.equal(computeSaving(PKGS, "home", 1, 300).pick.id, "157");
  assert.equal(computeSaving(PKGS, "cellular", 1, 100).perLine, 34);
  assert.equal(computeSaving(PKGS, "home", 1, 300).perLine, 149);
});
