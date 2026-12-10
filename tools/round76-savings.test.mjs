/**
 * סבב 76 — חמישה שערי נוסח שהכירו צורה אחת ופספסו את שכנתה.
 *
 * כל החמישה באותה מחלקה שההערות בקובץ מתעדות שוב ושוב: "תיקון שהוחל
 * על עותק אחד ולא על אחיו". בכולם הכיוון הוא **ניפוח** — הרשומה
 * מצהירה שהמחיר אינו המחיר, השער לא רואה את ההצהרה, והחבילה נכנסת
 * לבריכת ההשוואה במחיר ההטבה ומוכרזת כ"מחיר לנצח".
 *
 * 1. מדרגה שנמנית ב**מחזורי חיוב** מול הסכום (`12 מחזורי חיוב 59 ₪`).
 * 2. `מהמחזור ה-N` / `ממחזור חיוב ה-N` לצד `מחודש ה-N`.
 * 3. `לתקופה של חודש` / `לתקופה של חודשיים` לצד `למשך חודש`.
 * 4. העלייה **בסכום** ולא **למחיר** (`יעלה ב-25 ₪`, `מתייקר ב-25 ₪`).
 * 5. ב-`monthlySurchargePerLine`: הטריגר `תמורת`, והתואר `חודשית`
 *    על `תוספת` ועם ה"א הידיעה (`העלות החודשית`).
 *
 * ⚠️ רדום על הקטלוג של היום. נמדד לפני ואחרי מול `savings.ts` של
 * master: `declaresRiseInText` 50 רשומות, `monthlySurchargePerLine`
 * 4, `phoneLineCostsExtra` 7 — אפס תוספות ואפס הסרות; הבריכה נשארה
 * 11 סלולר / 2 בית, וכל 160 הבחירות (שני מסלולים × 1..10 קווים ×
 * שמונה סכומים) זהות. אלה שערים לרענון הבא.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { declaresRiseInText, monthlySurchargePerLine, isComparable, computeSaving } = await import(
  "../src/app/lp/catalog/savings.ts"
);

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));

/**
 * שיבוט של id 121 — הנבחרת בקו בודד — עם משפט אחד ובלי שאר הטקסט,
 * כדי שהשער שנבדק יהיה היחיד שיכול לפסול אותה.
 */
const clone = (text, extra = {}) => ({
  ...byId(121),
  description: text,
  benefits: [],
  logicName: "",
  priceAfterPromoNote: null,
  ...extra,
});

/** זוגות `[נוסח שהשער תמיד הכיר, הנוסח השכן שחמק]`. */
const RISE_PAIRS = [
  ['12 חודשים 59 ש"ח', '12 מחזורי חיוב 59 ש"ח'],
  ['מחודש ה-13 59 ש"ח', 'מהמחזור ה-13 59 ש"ח'],
  ['מהחודש ה-13 59 ש"ח', 'ממחזור חיוב ה-13 59 ש"ח'],
  ["לתקופה של 2 חודשים", "לתקופה של חודשיים"],
  ["למשך חודשיים", "לתקופה של חודש"],
  ['המחיר משתנה ל 59 ש"ח', 'המחיר יעלה ב-25 ש"ח'],
  ['המחיר משתנה ל 59 ש"ח', 'המחיר מתייקר ב-25 ש"ח'],
];

const SURCHARGE_PAIRS = [
  ['בתשלום של 8 ש"ח לחודש לכל קו', 'תמורת 8 ש"ח לחודש לכל קו'],
  ['עלות חודשית של 8 ש"ח לכל קו', 'תוספת חודשית של 8 ש"ח לכל קו'],
  ['עלות חודשית של 8 ש"ח לכל קו', 'העלות החודשית של 8 ש"ח לכל קו'],
];

test("הצהרת עלייה נתפסת גם בנוסח השכן, לא רק בזה שהשער נכתב סביבו", () => {
  for (const [known, neighbour] of RISE_PAIRS) {
    assert.equal(declaresRiseInText(clone(known)), true, `נוסח מוכר: ${known}`);
    assert.equal(declaresRiseInText(clone(neighbour)), true, `נוסח שכן: ${neighbour}`);
  }
});

test("תוספת חודשית לקו נתפסת גם ב-`תמורת` וגם עם התואר על `תוספת`", () => {
  for (const [known, neighbour] of SURCHARGE_PAIRS) {
    assert.equal(monthlySurchargePerLine(clone(known)), true, `נוסח מוכר: ${known}`);
    assert.equal(monthlySurchargePerLine(clone(neighbour)), true, `נוסח שכן: ${neighbour}`);
  }
});

test("הנוסח השכן מוציא את החבילה מהבריכה, כמו התאום שלו", () => {
  for (const [, neighbour] of [...RISE_PAIRS, ...SURCHARGE_PAIRS]) {
    const cheap = clone(neighbour, { price: 25 });
    assert.equal(isComparable(cheap, "cellular"), false, neighbour);

    /* ובלי השער היא הייתה הנבחרת, ומכריזה ₪3,300 במקום ₪3,180. */
    const pool = [...PKGS.filter((p) => String(p.id) !== "121"), cheap];
    const saving = computeSaving(pool, "cellular", 1, 300);
    assert.equal(String(saving.pick.id), "116", neighbour);
    assert.equal(saving.yearly, 3180, neighbour);
  }
});

test("`עולה` נשאר מחוץ לחלופת ה-`ב`, כי בהווה הוא גם `מחירו`", () => {
  /*
   * ⚠️ שמירה על הכרעה, לא על באג: `הראוטר עולה ב-20 ₪ לחודש` הוא
   * תוספת חודשית ולא עליית מחיר, ו-`promoRise` היה מדפיס עליו שבב
   * "תקופת מבצע". חמשת האחרים הם עתיד או התייקרות ואינם דו-משמעיים.
   */
  assert.equal(declaresRiseInText(clone('הראוטר עולה ב-20 ש"ח לחודש')), false);
  assert.equal(declaresRiseInText(clone('המחיר יעלה ב-20 ש"ח')), true);

  /** ו-`MONEY` דורש סימן מטבע, ולכן אחוז אינו סכום. */
  assert.equal(declaresRiseInText(clone("המחיר יעלה ב-5%")), false);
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

test("אפס התאמות חדשות על הקטלוג: 50 הצהרות עלייה ו-4 תוספות לקו", () => {
  assert.equal(PKGS.filter((p) => declaresRiseInText(p)).length, 50);
  assert.equal(PKGS.filter((p) => monthlySurchargePerLine(p)).length, 4);
});
