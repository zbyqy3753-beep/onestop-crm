/**
 * סבב 82 — האינווריאנט שההערה על `converterIncluded` קיבעה התיישן
 * והתהפך, וזו הבדיקה שמחזיקה אותו מדוד.
 *
 * ההערה ב-`SavingsCalculator.tsx` נימקה את ההכרעה (ש-`converters: null`
 * אינו הצהרה) בטענה מדידה: ש-`cardStats(157)` מחזירה `['מהירות גלישה']`
 * בלבד, ושלכן המחשבון הוא המשטח ה**יחיד** שמצהיר על ממיר כלול.
 * `format.ts` קיבל מאז קורא פרוזה (`convertersInProse`), והמדידה
 * מראה את ההיפוך: הכרטיס מדפיס אריח `ממיר כלול`, והמחשבון הוא זה
 * ששותק. ההתנהגות נשארה כפי שהיא בכוונה — הנוסח החלש אינו מבטיח
 * לגולש דבר שהרשומה מכחישה — ורק ההערה תוקנה.
 *
 * id 157 היא החבילה שהמסלול הביתי בוחר בכל כמות ובכל סכום, ולכן זו
 * הרשומה שהנוסח הזה מוצג עליה בפועל.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const sv = await import("../src/app/lp/catalog/savings.ts");
const fmt = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));

test("שתי רשומות בריכת הבית נושאות `converters: null` ו-`extraConverterCost: 15`", () => {
  for (const id of ["157", "3"]) {
    const p = byId(id);
    assert.equal(p.spec.converters, null);
    assert.equal(p.spec.extraConverterCost, 15);
    // כלומר השער של המחשבון (`spec.converters >= 1`) כבוי על שתיהן.
    assert.equal(typeof p.spec.converters === "number", false);
  }
});

test("הכרטיס כן מדפיס את העובדה — ההיפוך שההערה הקודמת לא ידעה עליו", () => {
  assert.equal(fmt.convertersInProse(byId("157")), 1);
  const captions = fmt.cardStats(byId("157")).map((s) => s.caption);
  assert.ok(captions.includes("ממיר כלול"), captions.join(" | "));
  // ואין כאן מספר שגוי: הפרוזה אומרת "ממיר 1 כלולים במחיר".
  assert.match(String(byId("157").description) + String(byId("157").benefits ?? ""), /ממיר\s*1/);
});

test("id 157 היא הבחירה הביתית בכל כמות ובכל סכום", () => {
  for (let lines = 1; lines <= 10; lines++) {
    for (const spend of [50, 150, 300, 800, 2000]) {
      assert.equal(String(sv.computeSaving(PKGS, "home", lines, spend).pick.id), "157");
    }
  }
});
