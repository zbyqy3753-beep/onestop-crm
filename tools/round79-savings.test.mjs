/**
 * סבב 79 — `FLAT_MONTHLY_FEE` ושלוש התוספות שהשער התאום נושא וזה לא.
 *
 * `monthlySurchargePerLine` סוגר בחלופה השלישית שלו את אותה הצהרה
 * בדיוק — `(?:עלות|תוספת)\s+ה?חודשית` — ובחלופה הראשונה גם את
 * הנקודתיים כמחבר. `FLAT_MONTHLY_FEE`, שתופס את אותה משפחה **בלי**
 * סמן "לקו", נכתב סביב `עלות חודשית` לבדה: לא `תוספת`, לא ה"א הידיעה
 * בין שתי המילים, ולא הנקודתיים. כלומר אותה עובדה, עם סמן "לקו"
 * נקראת בשלוש הצורות ובלעדיו — המשפחה שהשער הזה נכתב בשבילה — רק
 * באחת. זה הדפוס החוזר של הקובץ: תיקון שהוחל על אח אחד ולא על אחיו.
 *
 * כיוון הכשל הוא **ניפוח**: חיוב חודשי שהרשומה מצהירה עליו, הכותרת
 * מבטיחה שאינו קיים. על שיבוט של id 157 (הנבחרת בבית, ₪149) עם
 * `ותוספת חודשית של 4.40` הרשומה נשארת בבריכה והדף מפרסם ₪1,812
 * בשנה על חשבון שהרשומה עצמה מעמידה על ₪153.40.
 *
 * ⚠️ **אפס תזוזה נמדדה.** ההתאמה היחידה על 109 הרשומות נשארת id 53
 * (`דמי טיפול בהוראת קבע חדש פעמי 40 ועלות חודשית של 7.9`), הבריכה
 * נשארת 11 סלולר ו-2 בית, וכל 100 הבחירות (שני מסלולים × 1..10 קווים
 * × חמישה סכומים) זהות על `monthly`, `yearly`, `perLine` ו-`worthwhile`.
 * שער לרענון הבא.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { flatMonthlyFeeNotInPrice, isComparable, computeSaving } = await import(
  "../src/app/lp/catalog/savings.ts"
);

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));
/** שיבוט נקי — רק הטקסט שנבדק, בלי שאר הפרוזה של הרשומה. */
const say = (base, text, extra = {}) => ({
  ...base,
  name: "x",
  description: text,
  benefits: "",
  priceAfterPromoNote: "",
  ...extra,
});

test("flatMonthlyFeeNotInPrice: `תוספת`, ה״א הידיעה והנקודתיים הן אותה הצהרה", () => {
  const base = byId("121");
  const fee = (text) => flatMonthlyFeeNotInPrice(say(base, text));
  // הנוסח שבקטלוג היום (id 53) — נקרא לפני התיקון ואחריו.
  assert.equal(fee("דמי טיפול בהוראת קבע חדש פעמי 40 ועלות חודשית של 7.9"), true);
  // שלוש הצורות השכנות, אותה עובדה בדיוק.
  for (const text of [
    "ותוספת חודשית של 7.9",
    "והעלות החודשית של 7.9",
    "ותוספת החודשית של 7.9",
    'ועלות חודשית: 7.9 ש"ח',
    "ועלות חודשית 7.9 ₪",
  ]) {
    assert.equal(fee(text), true, text);
  }
});

test("flatMonthlyFeeNotInPrice: סכום ששווה לכותרת הוא החשבון ולא תוספת עליו", () => {
  // האינווריאנט שההערה על לכידת הסכום מתעדת — נשמר אחרי התיקון.
  const base = byId("121"); // price 34
  assert.equal(flatMonthlyFeeNotInPrice(say(base, "תוספת חודשית של 34 ₪")), false);
  assert.equal(flatMonthlyFeeNotInPrice(say(base, "העלות החודשית של 34")), false);
  assert.equal(flatMonthlyFeeNotInPrice(say(base, "תוספת חודשית של 0")), false);
});

test("flatMonthlyFeeNotInPrice: הקבוצה על הקטלוג החי לא זזה", () => {
  // id 53 דרך החלופה הראשונה (זו שתוקנה), וחמש רשומות ה-MESH דרך
  // החלופה השנייה (`בנוסף לעלות התוכנית`) — שתי הקבוצות לא זזו.
  const live = PKGS.filter((p) => flatMonthlyFeeNotInPrice(p))
    .map((p) => String(p.id))
    .sort();
  assert.deepEqual(live, ["102", "107", "108", "109", "53", "92"]);
});

test("סבב 79: הבריכה והבחירות לא זזו", () => {
  assert.deepEqual(
    PKGS.filter((p) => isComparable(p, "cellular"))
      .map((p) => String(p.id))
      .sort(),
    ["116", "117", "121", "25", "30", "35", "65", "66", "90", "91", "93"],
  );
  assert.deepEqual(
    PKGS.filter((p) => isComparable(p, "home"))
      .map((p) => String(p.id))
      .sort(),
    ["157", "3"],
  );
  // הבחירות שניתנות להגעה דרך הסלקטור: 121 לקו אחד, 117 מעליו, 157 בבית.
  for (const spend of [50, 100, 200, 400, 1000]) {
    assert.equal(String(computeSaving(PKGS, "cellular", 1, spend).pick.id), "121");
    assert.equal(String(computeSaving(PKGS, "home", 1, spend).pick.id), "157");
    for (let lines = 2; lines <= 10; lines++) {
      assert.equal(String(computeSaving(PKGS, "cellular", lines, spend).pick.id), "117");
    }
  }
});
