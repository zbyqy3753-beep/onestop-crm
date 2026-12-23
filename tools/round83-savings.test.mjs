/**
 * סבב 83 — שלושה שערים במנוע שהכירו צורה אחת ופספסו את השכנה.
 *
 * 1. `EXISTING_CUSTOMER_UNIT` מנתה ה"א הידיעה על נרדפת **אחת מתוך
 *    ארבע**: `ות הקיימים` לצד `ות קיימים`, בזמן ש-`ותיקים`,
 *    `ממשיכים` והיחיד `קיים` נשארו בלעדיה. `ללקוחות הממשיכים` /
 *    `ללקוחות הותיקים` / `ללקוח הקיים` — אותה הצהרה מילה במילה —
 *    עברו את השער. זה השער היחיד בקובץ שאין לו גיבוי משער אחר, והוא
 *    פוסל תנאי שהגולש **בהגדרה אינו מקיים**.
 *
 * 2. `ADDON_FREE_THEN_PAID` כיסתה שני סדרי מילים, והקטלוג כותב
 *    שלישי: סימן-חינם → **סכום** → עוגן-זמן. id 53 (`תכנית כשרה
 *    Extra Large`) כותבת `… בחינם … עלות 14.90 אחרי שנה`, ועוגן הזמן
 *    שלה (`אחרי שנה`) חי בתאום `RISE_IN_TEXT` ולא בעותק הזה.
 *
 * 3. חלופת `ב?תוספת…<ציוד>` ב-`ROUTER_PRICED_SEPARATELY` לא החריגה
 *    `\n` מהחלון, ולכן ההתאמה החיה היחידה שלה על כל הקטלוג הייתה
 *    `"תוספת תשלום\n\n*נתב"` ב-id 85 — ה-`תוספת` מתוך `ללא תוספת
 *    תשלום` מזווגת ל-`נתב` שבתבליט הבא. המסקנה נכונה והראיה מקרית,
 *    בדיוק כמו ב-id 123 שההערה שם מתעדת.
 *
 * **אפס תזוזה במספרים**, נמדד: הבריכה נשארה 11 סלולר
 * (25,30,35,65,66,90,91,93,116,117,121) ו-2 בית (3,157); כל 180
 * הבחירות בשני המסלולים × 1..10 קווים × 9 סכומים זהות; ותשעת שערי
 * הפסילה האחרים מחזירים אותן קבוצות. השינוי היחיד בקבוצה הוא
 * `addonFreeThenPaid`, שאליה מצטרפת id 53 — והיא נפסלת ממילא
 * ב-`flatMonthlyFeeNotInPrice` ובשער הכשרות, ולכן אינה זזה על המסך.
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

test("ה\"א הידיעה חלה על כל ארבע הנרדפות", () => {
  const sentences = [
    "דמי שימוש חודשיים: 25 ₪ ללקוחות קיימים",
    "דמי שימוש חודשיים: 25 ₪ ללקוחות הקיימים",
    "דמי שימוש חודשיים: 25 ₪ ללקוחות ממשיכים",
    "דמי שימוש חודשיים: 25 ₪ ללקוחות הממשיכים",
    "דמי שימוש חודשיים: 25 ₪ ללקוחות ותיקים",
    "דמי שימוש חודשיים: 25 ₪ ללקוחות הותיקים",
    "דמי שימוש חודשיים: 25 ₪ ללקוח קיים",
    "דמי שימוש חודשיים: 25 ₪ ללקוח הקיים",
    "דמי שימוש חודשיים: 25 ₪ למנויים ממשיכים",
    "דמי שימוש חודשיים: 25 ₪ למנויים הממשיכים",
  ];
  for (const s of sentences) {
    assert.equal(sv.priceForExistingCustomers(clone("121", s)), true, s);
  }
});

test("התנאי ההפוך ממשיך לא להיפסל", () => {
  for (const s of [
    "דמי שימוש חודשיים: 25 ₪ ללקוחות חדשים",
    "דמי שימוש חודשיים: 25 ₪ למצטרפים חדשים",
  ]) {
    assert.equal(sv.priceForExistingCustomers(clone("121", s)), false, s);
  }
  // וסמיכות למספר עדיין נדרשת.
  assert.equal(
    sv.priceForExistingCustomers(clone("121", "הטבה ללקוחות הקיימים בלי שום מחיר")),
    false,
  );
});

test("אפס תזוזה: קבוצת `priceForExistingCustomers` היא id 69 לבדה", () => {
  assert.deepEqual(ids(sv.priceForExistingCustomers), ["69"]);
});

test("תוסף חינם שהסכום שלו נכתב לפני עוגן הזמן", () => {
  assert.equal(sv.addonFreeThenPaid(byId("53")), true);
  // שלושת הסדרים, אותה הצהרה.
  const orders = [
    'שירות נוסף בחינם, עלות 14.90 אחרי שנה',
    'שירות נוסף חינם אח"כ בעלות 14.90 ש"ח לחודש',
    'שירות נוסף בעלות 7.90 ש"ח (הטבה של חודש ראשון ללא עלות)',
  ];
  for (const s of orders) {
    assert.equal(sv.addonFreeThenPaid(clone("121", s)), true, s);
  }
});

test("עליית מחיר אינה תוסף — ההבחנה שהשער נבנה סביבה", () => {
  // id 58 החיה: מחיר מוזל ואז מחיר קבע. אין סימן חינם, ולכן אין תוסף.
  assert.equal(
    sv.addonFreeThenPaid(
      clone("121", "מחיר מוזל של 39.90 לחודשיים ראשונים ולאחר מכן 49.90 לחודש"),
    ),
    false,
  );
});

test("אפס תזוזה: רק id 53 מצטרפת, ושאר השערים זהים", () => {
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
  assert.deepEqual(ids(sv.flatMonthlyFeeNotInPrice), ["53", "92", "102", "107", "108", "109"]);
});

test("`בתוספת…נתב` אינו נקרא מעבר לשבירת פסקה", () => {
  // הצורה המקרית של id 85: ההכחשה בתבליט אחד, הנתב בתבליט הבא.
  assert.equal(
    sv.routerPricedSeparately(
      clone("4", "*שירות סינון אתרים ללא תוספת תשלום\n\n*נתב כלול במחיר"),
    ),
    false,
  );
  // והצורה שהחלופה נוספה בשבילה, באותה שורה — עדיין נקראת.
  assert.equal(
    sv.routerPricedSeparately(
      clone("4", "לאחר מכן תוספת של 15 ₪ לחודש עבור הראוטר"),
    ),
    true,
  );
});

test("הבריכה והבחירה לא זזו", () => {
  const pool = (track) =>
    PKGS.filter((p) => sv.isComparable(p, track))
      .map((p) => String(p.id))
      .sort((a, b) => Number(a) - Number(b));
  assert.deepEqual(pool("cellular"), [
    "25",
    "30",
    "35",
    "65",
    "66",
    "90",
    "91",
    "93",
    "116",
    "117",
    "121",
  ]);
  assert.deepEqual(pool("home"), ["3", "157"]);

  const expected = { cellular: { 1: "121", rest: "117" }, home: "157" };
  for (let lines = 1; lines <= sv.MAX_LINES; lines++) {
    for (const spend of [50, 80, 120, 150, 200, 300, 500, 1000, 2000]) {
      const cell = sv.computeSaving(PKGS, "cellular", lines, spend);
      assert.equal(
        String(cell.pick?.id),
        lines === 1 ? expected.cellular[1] : expected.cellular.rest,
        `cellular ${lines}/${spend}`,
      );
      const home = sv.computeSaving(PKGS, "home", lines, spend);
      assert.equal(String(home.pick?.id), expected.home, `home ${lines}/${spend}`);
    }
  }
});
