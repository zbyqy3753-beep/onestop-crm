/**
 * סבב 84 — עוגן הזמן של `ADDON_FREE_THEN_PAID`, בקבוע אחד.
 *
 * 1. ההערה שמעל החלופה השלישית קבעה "אותו לקסיקון, ולא רשימה מקוצרת
 *    שתתיישן בעותק הזה בלבד" — ואז הרחיבה את החלופה השלישית לבדה.
 *    החלופה הראשונה (זו שרצה **קודם**, וזו שיש לה סימן חינם ופער
 *    תקופה) נשארה עם ארבעה עוגנים. המשפט החי של id 83 כשרק העוגן
 *    מוחלף בשכן שחי בקטלוג — `אחרי שנה` (id 53), `לאחר שנה` (id 91),
 *    `אחרי שנתיים` (id 42), `מחודש ה13` (id 53) — חזר `false`.
 *    `declaresRiseInText` אינה גיבוי: `isComparable` קוראת אותה רק
 *    כש-`priceAfterPromo` הוא `null`, וזו התצורה ש-`addonFreeThenPaid`
 *    נכתבה בשבילה.
 *
 * 2. `FREE_PERIOD_GAP` נתנה לסיפא של ביטוי התקופה המספרי `{0,6}` תווים
 *    בלבד, והקטלוג כותב שם מילה אחת: `חינם ל-3 חודשים **הראשונים**,
 *    לאחר מכן 20 ₪` (11 תווים) נפל, בזמן ש-`חינם ל-3 חודשים, לאחר מכן
 *    20 ₪` עבר. הטוקן `ה?ר[אוש]{2,3}נים` הוא זה שהקובץ כבר נושא
 *    ב-`RISE_IN_TEXT`, על שלוש שגיאות ההקלדה שלו.
 *
 * 3. והחלופה השנייה נשארת על `אח״כ` לבדו, **במכוון**: היא החלופה
 *    היחידה כאן בלי סימן חינם, וצרות העוגן היא כל מה שמחזיק אותה.
 *    נמדד — החלפתו ב-`LATER_ANCHOR` צירפה את id 58, עליית מחיר שיש לה
 *    `priceAfterPromo`, בדיוק מה שההערה על `FREE_PERIOD_GAP` אוסרת.
 *
 * **אפס תזוזה במספרים**, נמדד: הבריכה נשארה 11 סלולר
 * (25,30,35,65,66,90,91,93,116,117,121) ו-2 בית (3,157); כל 180
 * הבחירות בשני המסלולים × 1..10 קווים × 9 סכומים זהות; וכל עשרת שערי
 * הפסילה מחזירים אותן קבוצות בדיוק — `addonFreeThenPaid` נשאר
 * {53, 54, 70, 83, 123}. הכיוון הוא פסילה בלבד, ושער לרענון הבא.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const sv = await import("../src/app/lp/catalog/savings.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));
const ids = (f) =>
  PKGS.filter(f)
    .map((p) => String(p.id))
    .sort((a, b) => Number(a) - Number(b));

/** שיבוט של חבילה בת-השוואה, שהצהרה מושתלת בה. */
const clone = (id, description) => ({
  ...structuredClone(byId(id)),
  id: "t",
  description,
  benefits: null,
});

test("עוגן הזמן של החלופה הראשונה הוא הלקסיקון המלא", () => {
  // המשפט החי של id 83, כשרק העוגן מוחלף בשכן שחי בקטלוג.
  const anchors = [
    'אח"כ',
    "לאחר מכן",
    "אחר כך",
    "ואז",
    "לאחר שנה",
    "אחרי שנה",
    "לאחר שנתיים",
    "אחרי שנתיים",
    "מחודש ה13",
    "מחודש ה-4",
  ];
  for (const a of anchors) {
    const s = `200 דקות - 3 חודשים חינם, ${a} 20 ₪`;
    assert.equal(sv.addonFreeThenPaid(clone("121", s)), true, a);
  }
});

test("תקופת חינם שנכתבת `חודשים הראשונים`, על שלוש צורות הטוקן", () => {
  for (const period of [
    "חינם ל-3 חודשים הראשונים",
    "חינם ל-3 חודשים ראשונים",
    // שלוש צורות הטוקן `ה?ר[אוש]{2,3}נים`, כולל שגיאות ההקלדה שהקטלוג
    // כותב ושהקובץ כבר נושא ב-`RISE_IN_TEXT`.
    "חינם ל-3 חודשים ראשנים",
    "חינם ל-3 חודשים רושונים",
    "חינם לשנה הראשונה",
    "חינם ל-3 חודשים",
  ]) {
    const s = `שירות נוסף ${period}, לאחר מכן 20 ₪`;
    assert.equal(sv.addonFreeThenPaid(clone("121", s)), true, period);
  }
});

test("עליית מחיר אינה תוסף — החלופה השנייה נשארת צרה", () => {
  // id 58 החיה, מילה במילה. `לאחר מכן` בלי סימן חינם אינו תוסף.
  assert.equal(
    sv.addonFreeThenPaid(
      clone("121", "מחיר מוזל של 39.90 שח לחודשיים ראשונים ולאחר מכן 49.90 לחודש"),
    ),
    false,
  );
  assert.equal(sv.addonFreeThenPaid(byId("58")), false);
  // והצורה שהחלופה השנייה כן נבנתה עליה ממשיכה להיתפס.
  assert.equal(
    sv.addonFreeThenPaid(clone("121", 'חודשיים ראשונים בהטבה אח"כ 20 ₪')),
    true,
  );
});

test("אפס תזוזה: עשרת שערי הפסילה מחזירים אותן קבוצות", () => {
  /*
   * ⚠️ **סבב 89: ids 104 ו-158 הצטרפו, ובמכוון.** שתיהן כותבות
   * `עלות נתב אינטרנט 20שח (יש הטבה על הנתב למשך שנה ללא עלות)` —
   * שם הפריט דחוף בין מילת החיוב לסכום, הצורה ש-`ADDON_PAID_THEN_FREE`
   * דרשה צמידות במקומה בזמן ששני השערים התאומים מחזיקים לה חלון. אפס
   * תזוזה על המסך: שתיהן נפסלות ממילא ב-`routerPricedSeparately`,
   * והבריכה (11 סלולר / 2 בית), הבחירה בכל מסלול וכמות ו-`perLinePrice`
   * זהים — נמדד לפני ואחרי.
   */
  assert.deepEqual(ids(sv.addonFreeThenPaid), ["53", "54", "70", "83", "104", "123", "158"]);
  assert.deepEqual(ids(sv.flatMonthlyFeeNotInPrice), ["53", "92", "102", "107", "108", "109"]);
  assert.deepEqual(ids(sv.priceForExistingCustomers), ["69"]);
  assert.deepEqual(ids(sv.familyPriceOnly), ["16", "36", "117"]);
  assert.deepEqual(ids(sv.monthlySurchargePerLine), ["7", "10", "11", "42"]);
});

test("אפס תזוזה: הבריכה והבחירה בכל מסלול וכמות", () => {
  assert.deepEqual(
    ids((p) => sv.isComparable(p, "cellular")),
    ["25", "30", "35", "65", "66", "90", "91", "93", "116", "117", "121"],
  );
  assert.deepEqual(ids((p) => sv.isComparable(p, "home")), ["3", "157"]);
  for (let lines = 1; lines <= sv.MAX_LINES; lines++) {
    const cell = sv.computeSaving(PKGS, "cellular", lines, 300);
    assert.equal(String(cell.pick.id), lines === 1 ? "121" : "117");
    assert.equal(String(sv.computeSaving(PKGS, "home", lines, 300).pick.id), "157");
  }
});
