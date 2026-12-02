import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { detailRows, cardStats } = await import("../src/app/lp/catalog/format.ts");

const ALL = basePackages();
const byId = (id) => ALL.find((p) => String(p.id) === String(id));
const rowOf = (id, label) =>
  detailRows(byId(id)).find((r) => r.label === label)?.value ?? null;

/*
 * ────────────────────────────────────────────────────────────────────
 * סבב 71, `format.ts`. סבב 70 הוסיף את הסייג `· ליעדים נייחים`,
 * וקרא אותו בחלון **קדימה** בלבד. id 11 מצהירה את אותה
 * הגבלה בצורה השכנה — `לנייח בלבד` **לפני** המספר — ולכן
 * ה-200 שלה הודפס חשוף ליד ה-600 המסויג של id 7, מאותו ספק.
 * ────────────────────────────────────────────────────────────────────
 */

test("id 11 — הרשומה מגבילה את הדקות לנייח לפני המספר", () => {
  const p = byId("11");
  assert.match(p.description + " " + (p.benefits ?? ""), /לנייח בלבד 200 דק לחול/);
  // הספק לא מילא את השדה, ולכן המספר מגיע למסך דרך קורא הפרוזה.
  assert.equal(p.spec.intlMinutes, null);
});

/*
 * ⚠️ המספר המודפס השתנה בכוונה: לפני התיקון השורה הדפיסה
 * `200` בלי מילה על היעד, ובטבלת ההשוואה הזולה נראתה פחות
 * מסויגת מהיקרה — בזמן שהרשומה מטילה על שתיהן את אותה הגבלה.
 */
test("השורה מדפיסה את המספר עם הסייג", () => {
  assert.equal(rowOf("11", "דקות לחו״ל"), "200 · ליעדים נייחים");
  // ואותה נגזרת אחת על שני המשטחים.
  const stat = cardStats(byId("11")).find((s) => s.label === "דקות לחו״ל");
  if (stat) assert.match(stat.value, /ליעדים נייחים/);
});

test("סבב 70 לא נסדק: ids 7 ו-10 ממשיכים להדפיס את הסייג", () => {
  assert.equal(rowOf("7", "דקות לחו״ל"), "600 · ליעדים נייחים");
  assert.equal(rowOf("10", "דקות לחו״ל"), "500 · ליעדים נייחים");
});

/*
 * ⚠️ החלון האחורי נעצר בשבירת פסקה, מאותו נימוק שדחה את
 * id 17 בסבב 70. ids 37/38/39 כותבות פירוט פנימי והסכום
 * מדויק, ו-id 30 אינה מגבילה יעד — שלושתן נשארות חשופות.
 */
test("אפס התאמות חדשות: הסייג לא נדבק לאף רשומה אחרת", () => {
  const qualified = ALL.filter((p) =>
    detailRows(p).some(
      (r) => r.label === "דקות לחו״ל" && String(r.value).includes("ליעדים נייחים"),
    ),
  ).map((p) => String(p.id));
  assert.deepEqual(qualified.sort(), ["10", "11", "7"]);
});
