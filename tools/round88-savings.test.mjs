/**
 * סבב 88 — שלושה שערי כמות/זמן קיבלו את הצורה השכנה, באפס תזוזה.
 *
 * **1. ענף הטווח ב-`tierCapsAt` היה קורא הכמות היחיד בלי `ה?`.**
 * `unit` ו-`capUnit` — שתיהן ב**אותה פונקציה** — כותבות
 * `ה?(?:מנויים|מנוי|מנווים|קווים|קו)`, וההערה שמעל `unit` מנמקת את זה
 * בדיוק; ענף הטווח נשאר בלי ה"א הידיעה. הצורה המיודעת חיה בקטלוג
 * (id 27: `עד 1500GB גלישה לשלושת הקווים יחד`). הכיוון הוא **ניפוח**:
 * `false` פירושו "זו אינה תקרה", ואז מדרגת-התקרה מוחלת על כמויות
 * שהרשומה מעולם לא תמחרה, בזמן ש-`format.ts` מדפיס לצדה "2–3 קווים".
 *
 * **2. `LATER_ANCHOR` קיבל טוקן אחד משלושה.** סבב 87 הוסיף
 * `שנה ה?שניי?ה` בנימוק "השלים את הטוקן שחסר מול `RISE_IN_TEXT`" — ושם
 * הרשימה היא `שנה ה?שניי?ה|שנה ה?שלישית|שנה ה?רביעית`. שתי האחרונות
 * נשארו בחוץ באותה נשימה, והצורה חיה בקטלוג **באותה רשומה שבגללה
 * הטוקן נוסף**: id 158 כותבת `שנה שניה שלישית 229` ואז `שנה רביעית329`.
 *
 * **3. `והלאה` חסרה משלושת קוראי הכמות.** `PROSE_FLOOR` מונה ארבע
 * צורות (`ומעלה?|ויותר|ואילך|והלאה`) והקוראים מנו שלוש; ההערה שמעל
 * `PROSE_FLOOR` מנמקת במפורש את הוספת `ואילך` ("שלישית ברשימה הזו, לא
 * שתיים") והאיבר הרביעי לא הוחל חזרה. המילה חיה בקטלוג (id 17:
 * `מהחודש ה-13 והלאה- 59.9 ₪`), בהקשר זמן ולא כמות — ודווקא משום כך
 * ההרחבה בטוחה: היחידה נדרשת לפני המילה.
 *
 * **אפס תזוזה במספרים**, נמדד לפני ואחרי על כל 16 הממדים: הבריכה
 * נשארת 11 סלולר (25,30,35,65,66,90,91,93,116,117,121) / 2 בית
 * (3,157), `tierCapsAt` נשאר {36:2, 37:2, 57:3}, `addonFreeThenPaid`
 * נשאר {53, 54, 70, 83, 123}, וכל 180 הבחירות ו-130 ערכי
 * `perLinePrice` זהים.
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

/** שיבוט נושא-מדרגות, כמו ב-`round87-savings`. */
const tierClone = (description) => {
  const base = structuredClone(byId(121));
  return {
    ...base,
    id: "t",
    description,
    benefits: null,
    price: 40,
    priceAfterPromo: null,
    spec: { ...base.spec, lineTiers: [{ lines: 3, price: 22 }] },
  };
};

test("ענף הטווח ב-`tierCapsAt` קורא את היחידה גם מיודעת", () => {
  // אותה עובדה בדיוק, בהבדל של ה"א אחת.
  for (const unit of ["קווים", "הקווים", "מנויים", "המנויים", "מנווים", "המנווים"]) {
    const pkg = tierClone(`למצרפים 2-3 ${unit} – 22 ₪ למשך שנה`);
    assert.equal(sv.tierCapsAt(pkg, 3), true, unit);
    // והתקרה באמת חוסמת: מעליה המחיר חוזר למלא.
    assert.equal(sv.perLinePrice(pkg, 3), 22, unit);
    assert.equal(sv.perLinePrice(pkg, 10), 40, unit);
  }
});

test("`שנה שלישית` ו-`שנה רביעית` הן ציוני זמן כמו אחותן", () => {
  /*
   * המשפט החי של id 70, כשרק מילת העוגן מוחלפת — אותה מתודה שההערה על
   * השער מתעדת. לפני התיקון שתי האחרונות החזירו `false`, id 70 נכנסה
   * לבריכה ונעשתה הנבחרת, והכותרת על ₪350 עלתה מ-₪2,412 ל-₪2,580.
   */
  for (const anchor of ["אח״כ", "שנה שניה", "שנה שלישית", "שנה רביעית"]) {
    const pkg = {
      ...structuredClone(byId(70)),
      id: "t",
      benefits: null,
      description: `סיב 1000/100 כולל NEXT TV. 2 חודשים 12 ערוצי דרמות חינם ${anchor} 49.9`,
    };
    assert.equal(sv.addonFreeThenPaid(pkg), true, anchor);
    assert.equal(sv.isComparable(pkg, "home"), false, anchor);
  }
  // והצורה שהקטלוג כותב בפועל, ב-id 158.
  assert.match(byId(158).description ?? "", /שנה רביעית/);
});

test("`והלאה` נמנית עם `ומעלה` בשלושת קוראי הכמות", () => {
  /*
   * בצורת id 68 (`* קו בודד – 49.90 ₪ * 3 קווים <מילה> – 25 ₪ לקו`):
   * ארבע הצורות פוסלות את הרשומה, והחמישית השאירה אותה בבריכה, הפכה
   * אותה לנבחרת, ופרסמה מחיר של שלושה קווים כמחיר **קו בודד**.
   */
  for (const w of ["ומעלה", "ומעל", "ויותר", "ואילך", "והלאה"]) {
    const pkg = {
      ...structuredClone(byId(121)),
      id: "t",
      benefits: null,
      price: 25,
      priceAfterPromo: null,
      description: `* קו בודד – 49.90 ₪\n* 3 קווים ${w} – 25 ₪ לקו`,
    };
    assert.equal(sv.requiresMultipleLines(pkg), true, w);
    assert.equal(sv.isComparable(pkg, "cellular"), false, w);
  }
  // המילה חיה בקטלוג — בהקשר זמן, ולכן היחידה שלפניה היא ההגנה.
  assert.match(byId(17).description ?? "", /והלאה/);
  assert.equal(sv.requiresMultipleLines(byId(17)), false);
});

test("אפס תזוזה: הבריכה, השערים והמדרגות כפי שסבב 87 מדד אותם", () => {
  assert.deepEqual(ids((p) => sv.isComparable(p, "cellular")), [
    "25", "30", "35", "65", "66", "90", "91", "93", "116", "117", "121",
  ].sort((a, b) => Number(a) - Number(b)));
  assert.deepEqual(ids((p) => sv.isComparable(p, "home")), ["3", "157"]);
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

  const caps = [];
  for (const p of PKGS) {
    for (let l = 1; l <= sv.MAX_LINES; l++) if (sv.tierCapsAt(p, l)) caps.push(`${p.id}:${l}`);
  }
  assert.deepEqual(caps.sort(), ["36:2", "37:2", "57:3"]);
});
