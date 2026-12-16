/**
 * סבב 82 — שער התקרה של האריחים קורא את השדה הרביעי, כמו התאום שלו.
 *
 * הנימוק כבר כתוב מילה במילה מעל `discountIsCapped` ב-`catalog.ts`:
 * חמשת שערי הנוסח ב-`savings.ts` קוראים ארבעה שדות פרוזה דרך `gateText`,
 * ו-`priceAfterPromoNote` הוא "השדה הרביעי" שחייב להיכנס לשער התקרה.
 * `proseCapsAt` ב-`format.ts` נעצר על שלושה — ולכן אותה הצהרת "עד"
 * בדיוק הניבה שתי תוצאות לפי השדה שהיא יושבת בו.
 *
 * **אפס תזוזה נמדדה**, והבדיקה היא מה שמחזיק אותה: 11 הרשומות שנושאות
 * `priceAfterPromoNote` אינן נושאות בו הצהרת "עד" כלל.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const fmt = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));
const dataTile = (p) => fmt.cardStats(p).find((s) => s.caption === "גלישה בישראל")?.value ?? null;

test("אחת-עשרה רשומות נושאות `priceAfterPromoNote`, ואף אחת לא הצהרת `עד`", () => {
  const withNote = PKGS.filter((p) => p.priceAfterPromoNote).map((p) => String(p.id));
  assert.deepEqual(withNote, ["42", "58", "61", "23", "92", "132", "109", "108", "85", "83", "81"]);
  for (const id of withNote) {
    assert.equal(/(?<![א-ת])ו?עד\s*\d/.test(String(byId(id).priceAfterPromoNote)), false, id);
  }
});

test("תקרה שנכתבת דווקא בשדה הרביעי כן נקראת היום", () => {
  const base = { ...structuredClone(byId("28")), priceAfterPromoNote: null };
  base.spec = { ...base.spec, dataGb: 250 };
  // אותה הצהרה בדיוק, פעם בלי השדה ופעם בתוכו.
  const before = dataTile(base);
  const after = dataTile({ ...base, priceAfterPromoNote: "עד 250GB בהתאם לחבילה" });
  assert.notEqual(before, after);
  assert.match(String(after), /^עד /);
});

test("אף אריח בקטלוג אינו זז בעקבות הוספת השדה", () => {
  // המדידה: הסרת השדה מכל הרשומות אינה משנה אף אריח.
  for (const p of PKGS) {
    if (!p.priceAfterPromoNote) continue;
    const withoutNote = { ...structuredClone(p), priceAfterPromoNote: null };
    assert.deepEqual(fmt.cardStats(withoutNote), fmt.cardStats(p), String(p.id));
  }
});
