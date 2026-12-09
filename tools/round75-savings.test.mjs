/**
 * סבב 75 — שער הרצפה שבדק שני מחירים בזמן שהמנוע מפרסם שלושה.
 *
 * `priceIsFloor` נכתב סביב הנימוק שמתועד מעליו: "המספר שמגיע לכותרת
 * הוא מה ש-`perLinePrice` מחזירה" — ונבדקו `price` ו-`afterPrice`
 * לבדם. `perLinePrice` מחזירה גם `tier.price` מתוך `spec.lineTiers`,
 * כלומר מספר שלישי שאף שער לא בדק. הכיוון כאן הוא **ניפוח**: הצהרת
 * רצפה על מחיר המדרגה נשארה בלי פסילה, והדף פרסם "מ-₪25" כמחיר מוצק.
 *
 * ⚠️ רדום על הקטלוג של היום: ארבע רשומות נושאות `lineTiers`
 * (57, 68, 36, 37) ואף אחת אינה מצהירה רצפה על מחיר מדרגה. נמדד לפני
 * ואחרי — הבריכה נשארה 11 סלולר / 2 בית, וכל 160 הבחירות (שני מסלולים
 * × 1..10 קווים × שמונה סכומים) זהות. זה שער לרענון הבא.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { isComparable, proseFloorsAt, perLinePrice, computeSaving } = await import(
  "../src/app/lp/catalog/savings.ts"
);

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));

/** אותו משפט רצפה אמיתי שהקטלוג כותב ב-id 85. */
const FLOOR_NOTE = (value) => `לאחר מכן מ-${value} ₪ לחודש`;

test("הצהרת רצפה על מחיר מדרגה פוסלת, בדיוק כמו על ה-price", () => {
  const base = byId(121);
  assert.ok(base, "id 121 חייבת להיות בקטלוג (הנבחרת בקו בודד)");

  // שיבוט עם מדרגות בצורת id 68, ואותו משפט רצפה פעמיים: על ה-price
  // ועל מחיר המדרגה. לפני התיקון הראשון פסל והשני עבר.
  const withTiers = (note) => ({
    ...base,
    id: "T-129",
    price: 39.9,
    priceAfterPromo: null,
    priceAfterPromoNote: note,
    description: null,
    benefits: null,
    spec: { ...(base.spec ?? {}), lineTiers: [{ lines: 2, price: 25 }, { lines: 3, price: 22 }] },
  });

  const onPrice = withTiers(FLOOR_NOTE(39.9));
  const onTier = withTiers(FLOOR_NOTE(25));

  // שתיהן מצהירות רצפה — על מספר שהמנוע מפרסם.
  assert.equal(proseFloorsAt(onPrice, 39.9), true);
  assert.equal(proseFloorsAt(onTier, 25), true);
  assert.equal(perLinePrice(onTier, 2), 25, "זה המספר שהדף היה מדפיס");

  assert.equal(isComparable(onPrice, "cellular"), false);
  assert.equal(
    isComparable(onTier, "cellular"),
    false,
    "אותה הצהרה בדיוק, בשדה השכן — חייבת לפסול גם היא",
  );
});

test("מדרגה בלי הצהרת רצפה נשארת בבריכה", () => {
  const base = byId(121);
  const clean = {
    ...base,
    id: "T-clean",
    price: 39.9,
    priceAfterPromo: null,
    priceAfterPromoNote: null,
    description: null,
    benefits: null,
    spec: { ...(base.spec ?? {}), lineTiers: [{ lines: 2, price: 25 }, { lines: 3, price: 22 }] },
  };

  assert.equal(isComparable(clean, "cellular"), true);
});

/**
 * ⚠️ והמספרים שעל המסך לא זזו. ארבע הרשומות עם `lineTiers` נשארות
 * בדיוק במצב שהיו בו, והבריכה והבחירות מקובעות כאן.
 */
test("אפס תזוזה בבריכה ובבחירות", () => {
  const pool = (track) =>
    PKGS.filter((p) => isComparable(p, track))
      .map((p) => String(p.id))
      .sort()
      .join(",");

  assert.equal(pool("cellular"), "116,117,121,25,30,35,65,66,90,91,93");
  assert.equal(pool("home"), "157,3");

  assert.equal(String(computeSaving(PKGS, "cellular", 1, 300).pick?.id), "121");
  assert.equal(String(computeSaving(PKGS, "cellular", 3, 300).pick?.id), "117");
  assert.equal(String(computeSaving(PKGS, "home", 1, 300).pick?.id), "157");

  // ארבע הרשומות עם מדרגות — אף אחת לא נושאת הצהרת רצפה על מדרגה.
  for (const id of [57, 68, 36, 37]) {
    const p = byId(id);
    assert.ok(p, `id ${id} חייבת להיות בקטלוג`);
    for (const t of p.spec.lineTiers) {
      assert.equal(proseFloorsAt(p, t.price), false, `id ${id} — מדרגה ${t.lines}`);
    }
  }
});
