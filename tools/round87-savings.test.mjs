/**
 * סבב 87 — שלושה שערים במנוע קיבלו את הצורה השכנה, באפס תזוזה.
 *
 * **1. `LATER_ANCHOR` חסר `שנה שנייה`.** `RISE_IN_TEXT` מונה
 * `שנה ה?שניי?ה|שנה ה?שלישית|שנה ה?רביעית`, ו-`LATER_ANCHOR` — העוגן
 * של `addonFreeThenPaid` — מנה את כל ציוני הזמן האחרים ולא את זה.
 * הצורה **חיה בקטלוג**, ב-id 158: `מחיר 209 לשנה חודש ראשון חינם
 * שנה שניה שלישית 229 שנה רביעית 329` — כלומר סימן חינם ואחריו
 * המחיר שאחריו, בדיוק התצורה שהשער נכתב בשבילה.
 *
 * **2. שורת הרצפה ב-`tierCapsAt` פיגרה אחרי שלושת אחיה.** היא כתבה
 * `(?:ומעלה|ויותר|ואילך)` ו-`unit` בלי `מנווים` — שתי התוספות שנכפו
 * על `REQUIRES_MULTIPLE_LINES`, `headlineIsLineTierPrice`
 * ו-`PRICED_BY_LINE_COUNT` בסבבים 46 ו-48 בגלל `ל-2 מנווים ומעל`
 * של id 53. זו גם אי-עקביות **בתוך אותה פונקציה**: `capUnit` כן מונה
 * `מנווים`. הכיוון חמור, כי כאן `false` הוא ההיתר: בלי הטוקנים האלה
 * הצהרת רצפה נקראת כתקרה, המדרגה נזרקת, ו-`perLinePrice` חוזר למחיר
 * המלא — בעוד `format.ts` מדפיס לצדה "עד N קווים".
 *
 * **3. חיוב נתב בלי סימן מטבע.** כל חלופות הכסף בשער דורשות
 * `MONEY_NONZERO`, והקטלוג כותב מחירים חודשיים חשופים לאורכו
 * (`לאחר מכן 99` ב-id 81, `מחיר לאחר שנה 329` ב-104). הצמידות
 * בחלופה החדשה **הדוקה** (`[ \t]{0,3}`) ולא `\D{0,15}` של אחותה עם
 * המטבע — הכלל שהקובץ חוזר עליו: בלי מטבע המספר הבא אינו בהכרח סכום.
 *
 * **4. `PHONE_LINE` וה"א הידיעה.** הרשימה מנתה `קו הטלפון` ולא
 * `קו הביתי`. רדום (אפס מופעים), והשער אינו נקרא ב-`isComparable`.
 *
 * **אפס תזוזה במספרים**, נמדד לפני ואחרי על כל 109 הרשומות:
 * `addonFreeThenPaid` נשאר {53, 54, 70, 83, 123},
 * `routerPricedSeparately` נשאר {85, 92, 102, 104, 107, 108, 109,
 * 114, 124, 158}, `phoneLineCostsExtra` נשאר {81, 92, 102, 107, 108,
 * 109, 157}, `tierCapsAt` נשאר {36:2, 37:2, 57:3}, הבריכה נשארת 11 סלולר
 * (25,30,35,65,66,90,91,93,116,117,121) / 2 בית (3,157), וכל 260
 * הבחירות ו-`perLinePrice` בכל 1..10 קווים זהים.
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
const clone = (id, description, extra = {}) => ({
  ...structuredClone(byId(id)),
  id: "t",
  description,
  benefits: null,
  ...extra,
});

/**
 * שיבוט נושא-מדרגות: `lineTiers` יושב ב-`spec` (שם `tierTable` קורא
 * אותו), ו-`priceAfterPromo` מאופס כי `perLinePrice` חוזר למחיר שאחרי
 * המבצע לפני שהוא מגיע למדרגות בכלל.
 */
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

test("`שנה שנייה` היא ציון זמן כמו אחיותיה ב-`RISE_IN_TEXT`", () => {
  /*
   * המשפט החי של id 70 (`2 חודשים 12 ערוצי דרמות חינם אח״כ 49.9`),
   * כשרק מילת העוגן מוחלפת — אותה מתודה שההערה על השער מתעדת.
   */
  const anchors = [
    "אח״כ",
    "לאחר מכן",
    "בתום התקופה",
    "שנה שניה",
    "שנה שנייה",
    "שנה השניה",
  ];
  for (const anchor of anchors) {
    const pkg = clone(70, `2 חודשים 12 ערוצי דרמות חינם ${anchor} 49.9 ש"ח`);
    assert.equal(
      sv.addonFreeThenPaid(pkg),
      true,
      `"${anchor}" לא נקרא כציון זמן, והתוספת שמתחילה חינם עברה כחינם לתמיד`,
    );
  }
});

test("`שנה שנייה` ב-`LATER_ANCHOR` אינה מזיזה את קבוצת השער", () => {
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
});

test("שורת הרצפה ב-`tierCapsAt` מכירה `ומעל` ו-`מנווים`", () => {
  /*
   * שיבוט של id 121 עם מדרגה מוצהרת ב-3 קווים: הצהרת **רצפה** חייבת
   * להחזיר `false` ("זו אינה תקרה") בכל ארבע הצורות, אחרת המדרגה
   * נזרקת וה-₪22 מוחלף במחיר המלא.
   */
  const forms = [
    'עד 3 מנויים כולל 25 ש״ח, 3 מנויים ומעלה 22 ש״ח',
    'עד 3 מנויים כולל 25 ש״ח, 3 מנויים ומעל 22 ש״ח',
    'עד 3 מנווים כולל 25 ש״ח, 3 מנווים ומעלה 22 ש״ח',
    'עד 3 מנווים כולל 25 ש״ח, 3 מנווים ומעל 22 ש״ח',
    'עד 3 קווים כולל 25 ש״ח, 3 קווים ומעל 22 ש״ח',
  ];
  for (const form of forms) {
    const pkg = tierClone(form);
    assert.equal(
      sv.tierCapsAt(pkg, 3),
      false,
      `"${form}" נקרא כתקרה, בעוד הרשומה מצהירה על רצפה`,
    );
    assert.equal(
      sv.perLinePrice(pkg, 5),
      22,
      `המדרגה נזרקה ב-"${form}" והמחיר לקו חזר למחיר המלא`,
    );
  }
});

test("`ומעלה` נשאר מסלול ההתאמה הראשון, ו-`עד N` עדיין תקרה", () => {
  const capped = tierClone('עד 3 מנויים 25 ש״ח');
  assert.equal(sv.tierCapsAt(capped, 3), true, "`עד 3 מנויים` חדל להיקרא כתקרה");
  // והקבוצה החיה לא זזה: רק ids 36 ו-57 נושאות תקרה בקטלוג.
  const caps = [];
  for (const p of PKGS) for (let l = 1; l <= 10; l++) if (sv.tierCapsAt(p, l)) caps.push(`${p.id}:${l}`);
  assert.deepEqual(caps.sort(), ["36:2", "37:2", "57:3"]);
});

test("חיוב נתב חשוף ממטבע פוסל כמו אחיו עם המטבע", () => {
  const forms = [
    'עלות נתב 20 ש"ח',
    "עלות נתב 20",
    "עלות נתב: 20",
    "עלות נתב של 20",
    "עלות הנתב 20",
  ];
  for (const form of forms) {
    const pkg = clone(157, `אינטרנט ביתי 1000 מגה. ${form} לחודש`);
    assert.equal(
      sv.routerPricedSeparately(pkg),
      true,
      `"${form}" לא נקרא כחיוב נתב, והכותרת הבטיחה חיסכון על מחיר שאינו נגבה`,
    );
  }
});

test("הצמידות ההדוקה: מספר שאינו מחיר אינו פוסל, ואפס אינו חיוב", () => {
  // חלון רחב היה קורא כאן ₪100 ופוסל רשומה על מספר שאינו מחיר.
  const notAPrice = clone(157, "אינטרנט ביתי. עלות נתב: כלול, מהירות 100 מגה");
  assert.equal(sv.routerPricedSeparately(notAPrice), false);
  // הנוסח החי של id 81 — אפס אינו חיוב, בשתי הצורות.
  for (const zero of ['עלות נתב 0 ש"ח', "עלות נתב 0"]) {
    assert.equal(
      sv.routerPricedSeparately(clone(157, `אינטרנט ביתי. ${zero}`)),
      false,
      `"${zero}" נקרא כחיוב`,
    );
  }
});

test("החלופה החשופה אינה מזיזה את קבוצת `routerPricedSeparately`", () => {
  assert.deepEqual(ids(sv.routerPricedSeparately), [
    "85",
    "92",
    "102",
    "104",
    "107",
    "108",
    "109",
    "114",
    "124",
    "158",
  ]);
});

test("`PHONE_LINE` סולח על הידיעה בשני הגרעינים", () => {
  const forms = [
    'עלות קו ביתי 20 ש"ח',
    'עלות הקו הביתי 20 ש"ח',
    'הקו הביתי בעלות 20 ש"ח',
    'עלות קו הטלפון 20 ש"ח',
  ];
  for (const form of forms) {
    const pkg = clone(157, `אינטרנט ביתי 1000 מגה. ${form} לחודש`);
    assert.equal(
      sv.phoneLineCostsExtra(pkg),
      true,
      `"${form}" לא נקרא, והגילוי על קו הטלפון נעלם מהכרטיס`,
    );
  }
  assert.deepEqual(ids(sv.phoneLineCostsExtra), [
    "81",
    "92",
    "102",
    "107",
    "108",
    "109",
    "157",
  ]);
});

test("הבריכה והבחירות לא זזו באף אחד מארבעת השערים", () => {
  assert.deepEqual(
    ids((p) => sv.isComparable(p, "cellular")),
    ["25", "30", "35", "65", "66", "90", "91", "93", "116", "117", "121"],
  );
  assert.deepEqual(ids((p) => sv.isComparable(p, "home")), ["3", "157"]);
  // הנבחרת בכל מסלול וכמות, על חשבון מייצג.
  for (let units = 1; units <= 10; units++) {
    const cell = sv.computeSaving(PKGS, "cellular", units, 300);
    assert.equal(String(cell.pick?.id), units === 1 ? "121" : "117");
    const home = sv.computeSaving(PKGS, "home", units, 350);
    assert.equal(String(home.pick?.id), "157");
  }
});
