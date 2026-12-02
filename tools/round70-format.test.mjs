import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { detailRows, cardStats, HIDDEN_COMPARE_CAPTION } = await import(
  "../src/app/lp/catalog/format.ts"
);

const ALL = basePackages();
const byId = (id) => ALL.find((p) => String(p.id) === String(id));
const rowOf = (id, label) =>
  detailRows(byId(id)).find((r) => r.label === label)?.value ?? null;

/*
 * ─────────────────────────────────────────────────────────────────────
 * סבב 70, `format.ts`. דקות חו״ל שהרשומה מגבילה ליעדים נייחים הודפסו
 * שטוחות, ליד אותו מספר בדיוק מרשומה ללא הגבלת יעד. הסייג מודפס ולא
 * נמחק מספר — אותו כלל של `dataSharedAcrossLines` ושל `intlExtra`.
 * ─────────────────────────────────────────────────────────────────────
 */

/* ── 1. `· ליעדים נייחים` ──────────────────────────────────────────── */

test("ids 7 ו-10 — הרשומה באמת מגבילה את הדקות ליעדים נייחים", () => {
  assert.match(byId("7").description, /600 דקות לחול ליעדים נייחים/);
  assert.match(byId("10").description, /500 דקות לחול ליעדים נייחים/);
  assert.equal(byId("7").spec.intlMinutes, null);
  assert.equal(byId("10").spec.intlMinutes, null);
});

/*
 * ⚠️ המספר השתנה בתצוגה משני ערכים שטוחים לערכים מסויגים: לפני
 * התיקון השורה הדפיסה `600` ו-`500` בלי מילה על היעד, וה-`500` של
 * id 10 יושב בטבלה ליד ה-`500` של id 37 (שבה 100 מהדקות הן גם
 * לניידים) ושל id 30 (ללא הגבלת יעד) — שלושה מספרים זהים על שלוש
 * תכולות שונות.
 */
test("השורה מדפיסה את המספר עם הסייג", () => {
  assert.equal(rowOf("7", "דקות לחו״ל"), "600 · ליעדים נייחים");
  assert.equal(rowOf("10", "דקות לחו״ל"), "500 · ליעדים נייחים");
});

/*
 * ⚠️ ids 37/38/39 כותבות `400 ליעדים נייחים ועוד 100 ליעדים נייחים
 * וניידים` — הפירוט פנימי והסכום 500 מדויק, ולכן המספר המודפס אינו
 * צמוד לאף הצהרת יעד והן נשארות שטוחות. זה המקרה שבגללו הבדיקה
 * נקשרת למספר המודפס עצמו ולא לנוכחות המילים בטקסט.
 */
test("ids 37/38/39 נשארות שטוחות — הסכום מדויק", () => {
  for (const id of ["37", "38", "39"]) {
    assert.equal(rowOf(id, "דקות לחו״ל"), "500", `id ${id}`);
  }
});

test("id 30 ו-id 35, ללא הגבלת יעד, נשארות שטוחות", () => {
  assert.equal(rowOf("30", "דקות לחו״ל"), "500");
  assert.equal(rowOf("35", "דקות לחו״ל"), "240");
});

/*
 * ⚠️ סבב 71 הוסיף את id 11 לרשימה, ולכן המספר כאן הוא שלוש ולא
 * שתיים: השער קרא את הסייג בחלון קדימה בלבד, ו-id 11 מצהירה
 * אותה הגבלה בצורה השכנה — `לנייח בלבד` לפני המספר.
 * הכיוון לא השתנה — הסתייגות בלבד. ראה `round71-format.test.mjs`.
 *
 * ⚠️ שלוש רשומות בלבד זזות על המסך, וכולן בכיוון ההסתייגות. אף
 * מספר אינו נמחק ואף שורה אינה נוספת או נעלמת.
 */
test("שלוש רשומות בדיוק נושאות את הסייג, מתוך 109", () => {
  const tagged = ALL.filter((p) =>
    [...detailRows(p), ...cardStats(p)].some((r) =>
      String(r.value ?? "").includes("· ליעדים נייחים"),
    ),
  ).map((p) => String(p.id));
  assert.deepEqual(tagged.sort(), ["10", "11", "7"]);
});

/* ── 2. התואר של המונה שמוסתר בסינון ───────────────────────────────── */

/*
 * ⚠️ הכיתוב עבר לכאן, ליד `PACKAGES_CAPTION`/`PLANS_CAPTION`, כדי
 * שלא יתיישן מהם בנפרד — שם העצם גודר שם, והתואר נשאר בנקבה בתוך
 * אותה פסקה בשורת התוצאות.
 */
test("בחשמל זכר, בסלולר ובבית נקבה, ושניהם ביחיד וברבים", () => {
  assert.equal(HIDDEN_COMPARE_CAPTION(1, true), "מוסתר");
  assert.equal(HIDDEN_COMPARE_CAPTION(2, true), "מוסתרים");
  assert.equal(HIDDEN_COMPARE_CAPTION(1, false), "מוסתרת");
  assert.equal(HIDDEN_COMPARE_CAPTION(2, false), "מוסתרות");
});
