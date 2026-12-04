/**
 * סבב 72 — שתי הצהרות שהקטלוג כותב בצורה השכנה, ושני שערים פספסו.
 *
 * שתי הבדיקות כאן מקבעות **פערי ניסוח שנסגרו**, ושתיהן רדומות על
 * הקטלוג של היום: אף מספר ואף שורה לא זזו (נמדד לפני ואחרי על כל 109
 * הרשומות — הבריכה נשארה 11 סלולר / 2 בית, וכל 180 הבחירות בשני
 * המסלולים ובכל 1..10 הקווים זהות). מה שנסגר הוא הרשומה הבאה שתנסח כך.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages, logicName } = await import("../src/app/lp/catalog/catalog.ts");
const { requiresMultipleLines, isComparable } = await import("../src/app/lp/catalog/savings.ts");
const { vodInProse } = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));

/** קלון של רשומה אמיתית עם טקסט מוחלף — כדי לבדוק את הצורה ולא את המקרה. */
const withText = (p, name) => ({ ...p, name, description: null, benefits: null, priceAfterPromoNote: null });

test('requiresMultipleLines קוראת כמות→מחיר גם בלי מילת היחידה ("4 ב 130")', () => {
  const golan = byId(28);
  assert.ok(golan, "id 28 חייבת להיות בקטלוג");

  // ⚠️ הצורה עצמה, מנותקת מהעוגנים המקריים של הרשומה: id 28 נפסלת היום
  // דרך `קו שני` שבסוגר, ו-id 29 דרך סימן הגרסה `*2*` לבדו. הקלון מחזיק
  // את ההצהרה ואת שום דבר מלבדה.
  assert.equal(requiresMultipleLines(withText(golan, "4 ב 130")), true);
  assert.equal(requiresMultipleLines(withText(golan, "4 ב-130")), true);
  assert.equal(requiresMultipleLines(withText(golan, "3 ב 99")), true);

  // הצורה עם מילת היחידה ממשיכה להיתפס, כמקודם.
  assert.equal(requiresMultipleLines(withText(golan, "4 קווים ב 130")), true);
  assert.equal(requiresMultipleLines(withText(golan, "4 מנווים ב 130")), true);

  // ⚠️ והגידורים: כמות של ספרה אחת ומחיר של שתיים עד ארבע ספרות. בלעדיהם
  // הצורה רופפת דיה לתפוס נפח גלישה שיושב ליד מחיר.
  assert.equal(requiresMultipleLines(withText(golan, "גלישה 250 ב 5 מהירויות")), false);
  assert.equal(requiresMultipleLines(withText(golan, "250GB ב 99999")), false);
});

test("שתי רשומות גולן נשארות מחוץ לבריכה, וכעת על הצהרת התמחור של עצמן", () => {
  for (const id of [28, 29]) {
    const p = byId(id);
    assert.ok(p, `id ${id} חייבת להיות בקטלוג`);
    assert.equal(requiresMultipleLines(p), true, `id ${id} מצהירה על מחיר לכמה קווים`);
    assert.equal(isComparable(p, "cellular"), false, `id ${id} אינה בת-השוואה`);
  }
});

test("בריכת ההשוואה לא זזה: 11 סלולר, 2 בית", () => {
  const pool = (track) =>
    PKGS.filter((p) => isComparable(p, track))
      .map((p) => String(p.id))
      .sort();

  // ⚠️ המספרים האלה מקובעים כאן כדי שתיקון ניסוח עתידי לא יזיז בריכה
  // בשקט. שינוי שלהם חייב להיות מכוון ומוסבר בקומיט.
  assert.deepEqual(pool("cellular"), ["116", "117", "121", "25", "30", "35", "65", "66", "90", "91", "93"]);
  assert.deepEqual(pool("home"), ["157", "3"]);
});

test('vodInProse קוראת את הסדר ההפוך ("VOD: כולל במחיר")', () => {
  const p70 = byId(70);
  assert.ok(p70, "id 70 חייבת להיות בקטלוג");

  // הרשומה החיה: הניסוח שלה הוא `VOD: כולל במחיר`, והקורא החזיר `null`.
  assert.equal(vodInProse(p70), true);

  // הסדר הראשון ממשיך להיתפס (id 71 `כולל VOD`, id 89 `כולל ערוצים + vod`).
  assert.equal(vodInProse(byId(71)), true);
  assert.equal(vodInProse(byId(89)), true);

  // ⚠️ וההכרעה על id 72 אינה מתהפכת: `VOD_EXCLUDED` נבדק ראשון.
  assert.equal(vodInProse(byId(72)), false);
});

test("שורת ה-VOD על המסך לא זזה — ה-spec קודם לפרוזה", () => {
  // ⚠️ `detailRows` מגישה `s.vodIncluded ?? vodInProse(pkg)`, ול-id 70 יש
  // `spec.vodIncluded: true`. כלומר התיקון רדום היום בדיוק כפי שההערה
  // בקובץ מצהירה, והוא שער לרענון הבא שבו ה-spec ישתוק.
  const p70 = byId(70);
  assert.equal(p70.spec?.vodIncluded, true, "אם זה השתנה — התיקון אינו רדום עוד");

  // אף רשומה שה-spec שלה שותק אינה מושפעת מהצורה שנוספה.
  const affected = PKGS.filter(
    (p) => (p.spec?.vodIncluded ?? null) === null && /VOD\s*:?\s{0,3}(?:כלול|כולל)/i.test(
      [logicName(p), p.description, p.benefits].filter(Boolean).join(" "),
    ),
  ).map((p) => String(p.id));
  assert.deepEqual(affected, []);
});
