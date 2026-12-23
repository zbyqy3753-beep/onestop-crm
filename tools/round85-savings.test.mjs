/**
 * סבב 85 — `LATER_ANCHOR` נושא את הלקסיקון של `RISE_IN_TEXT`, לא עותק מקוצר שלו.
 *
 * ההערה שמעל הקבוע קובעת מילה במילה "אותו לקסיקון, ולא רשימה מקוצרת
 * שתתיישן בעותק הזה בלבד", וסבב 84 הוסיף את עוגני השנה. ארבעה עוגנים
 * ש-`RISE_IN_TEXT` כן נושא נשארו בחוץ, **וכולם חיים בקטלוג היום**:
 *
 *   `מהחודש ה-N`      — ids 17, 59
 *   `בתום התקופה`     — ids 1, 2
 *   `לאחר N חודשים`   — id 23 (ו-`מחזורי חיוב` כיחידה, ids 1, 2, 36)
 *   `מחיר לאחר …`     — ids 61, 104, 108, 109
 *
 * זה אינו תיאורטי: `declaresRiseInText`, שתופסת את כל העוגנים האלה,
 * **אינה** גיבוי כאן — `isComparable` קוראת אותה רק כש-`priceAfterPromo`
 * הוא `null`, וזו בדיוק התצורה ש-`addonFreeThenPaid` נכתבה בשבילה.
 * ה-id שיושב בתצורה הזו הוא **70** (`סיב 1000/100 כולל NEXT TV`,
 * price 119 / priceAfterPromo 135): `addonFreeThenPaid` הוא השער
 * היחיד שמחזיק אותה מחוץ לבריכה (router/flat/phone/floor כולם false),
 * וה-135 שלה זול מ-149 של id 157, הנבחרת בבית. נמדד על המשפט החי שלה
 * כשרק מילת העוגן מוחלפת בשכן שחי בקטלוג: השער השתתק, id 70 נכנסה
 * לבריכה והפכה לנבחרת, והכותרת על חשבון של ₪350 עלתה מ-₪2,412 לשנה
 * ל-₪2,580 — ₪168 שנבנים על מחיר שהרשומה עצמה מגבילה לחודשיים.
 *
 * ⚠️ החלופה השנייה נשארת על `אח״כ` לבדו, **במכוון** — היא החלופה
 * היחידה כאן בלי סימן חינם, וצרות העוגן היא כל מה שמחזיק אותה (סבב 84
 * מדד: החלפתו צירפה את id 58, עליית מחיר שאסור לשער הזה לתפוס).
 *
 * **אפס תזוזה במספרים**, נמדד לפני ואחרי: `addonFreeThenPaid` נשאר
 * {53, 54, 70, 83, 123}, הבריכה 11 סלולר / 2 בית, וכל 140 הבחירות
 * (2 מסלולים × 1..10 קווים × 7 סכומים) זהות עד הערך האחרון. הכיוון
 * הוא פסילה בלבד — העוגן החסר היה **מנפח**: הוא מכניס רשומה לבריכה.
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

test("עוגן הזמן נושא את ארבע הצורות שהקטלוג כותב ו-RISE_IN_TEXT כבר מכיר", () => {
  const anchors = [
    // `מהחודש ה-N` — ids 17, 59.
    "מהחודש ה-3",
    "מהחודש ה3",
    // `בתום התקופה` / `בסיום המבצע` — ids 1, 2.
    "בתום התקופה",
    "בתום ההטבה",
    "בסיום המבצע",
    // `לאחר N חודשים` — id 23; והיחידה `מחזורי חיוב` — ids 1, 2, 36.
    "לאחר 2 חודשים",
    "אחרי 12 חודשים",
    "לאחר 24 מחזורי חיוב",
    // `מחיר לאחר …` — ids 61, 104, 108, 109.
    "מחיר לאחר ההטבה",
  ];
  for (const a of anchors) {
    // המשפט החי של id 83, כשרק מילת העוגן מוחלפת.
    const s = `200 דקות - 3 חודשים חינם, ${a} 20 ₪`;
    assert.equal(sv.addonFreeThenPaid(clone("121", s)), true, a);
  }
});

test("ההצהרה של id 70 נתפסת בכל אחת מהצורות השכנות", () => {
  // המשפט החי: `2 חודשים 12 ערוצי דרמות חינם אח״כ 49.9`.
  for (const a of ['אח"כ', "מהחודש ה-3", "בתום התקופה", "לאחר 2 חודשים", "מחיר לאחר ההטבה"]) {
    const p = clone("70", `2 חודשים 12 ערוצי דרמות חינם ${a} 49.9`);
    assert.equal(sv.addonFreeThenPaid(p), true, a);
    assert.equal(sv.isComparable(p, "home"), false, a);
  }
});

test("עליית מחיר אינה תוסף — החלופה השנייה נשארת צרה", () => {
  // id 58 החיה, מילה במילה: `לאחר מכן` בלי סימן חינם אינו תוסף.
  assert.equal(sv.addonFreeThenPaid(byId("58")), false);
  assert.equal(
    sv.addonFreeThenPaid(
      clone("121", "מחיר מוזל של 39.90 שח לחודשיים ראשונים ולאחר מכן 49.90 לחודש"),
    ),
    false,
  );
  // ושום עוגן חדש אינו הופך פרוזה בלי סימן חינם לתוסף.
  for (const a of ["מהחודש ה-3", "בתום התקופה", "לאחר 2 חודשים", "מחיר לאחר ההטבה"]) {
    assert.equal(
      sv.addonFreeThenPaid(clone("121", `מחיר מוזל של 39.90 שח לחודשיים, ${a} 49.90`)),
      false,
      a,
    );
  }
});

test("אפס תזוזה: שערי הפסילה מחזירים אותן קבוצות", () => {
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
    const home = sv.computeSaving(PKGS, "home", lines, 350);
    assert.equal(String(home.pick.id), "157");
    assert.equal(home.perLine, 149);
  }
});
