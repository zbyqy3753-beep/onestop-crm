import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const {
  declaresRiseInText,
  monthlySurchargePerLine,
  priceForExistingCustomers,
  isComparable,
  computeSaving,
} = await import("../src/app/lp/catalog/savings.ts");

const ALL = basePackages();
const byId = (id) => ALL.find((p) => String(p.id) === String(id));
/** שיבוט של רשומה אמיתית שכל הפרוזה שלה הוחלפה במשפט אחד נבדק. */
const twin = (id, description) => ({ ...byId(id), id: `${id}X`, description });

/*
 * ─────────────────────────────────────────────────────────────────────
 * סבב 70, `savings.ts`. שלושה שערים, ובכולם אותו דפוס שהקובץ מתעד
 * שוב ושוב: הצהרה אחת, שני נוסחים, ושער שמכיר אחד מהם. כל שלושת
 * התיקונים הם **אפס תזוזה** בקטלוג של היום — הבריכה (11 סלולר,
 * 2 בית) והבחירה בכל מסלול ובכל כמות 1..10 זהות לפני ואחרי, וכל
 * 109 דגלי השערים זהים. הם שערים לרענון הבא, וכולם בכיוון הפסילה.
 * ─────────────────────────────────────────────────────────────────────
 */

/* ── 1. `מחזורי חיוב` הוכר בחלופת זמן אחת מתוך ~16 ─────────────────── */

/*
 * ההערה בקובץ קובעת ש"'מחזור חיוב' הוא חודש בשפה של המפעיל", והמילה
 * נוספה אז ל-`למשך` לבדה. הצורה חיה בשלוש רשומות, ולכן זה הניסוח
 * שהמחלץ באמת מביא.
 */
test("שלוש הרשומות שכותבות `מחזורי חיוב` ממשיכות להיפסל", () => {
  for (const id of ["1", "2", "36"]) {
    assert.match(byId(id).description, /מחזורי ה?חיוב/);
    assert.equal(declaresRiseInText(byId(id)), true);
  }
});

test("`לאחר N מחזורי חיוב` נפסל כמו `לאחר N חודשים`", () => {
  const months = twin("121", "לאחר 12 חודשים יעמדו דמי השימוש על 60 ₪");
  const cycles = twin("121", "לאחר 12 מחזורי חיוב יעמדו דמי השימוש על 60 ₪");
  assert.equal(declaresRiseInText(months), true);
  assert.equal(declaresRiseInText(cycles), true);
});

test("`תוקף מבצע N מחזורי חיוב` נפסל כמו `תוקף מבצע N חודשים`", () => {
  assert.equal(declaresRiseInText(twin("121", "תוקף מבצע 12 חודשים")), true);
  assert.equal(declaresRiseInText(twin("121", "תוקף מבצע 12 מחזורי חיוב")), true);
});

test("`מחזורי החיוב הראשונים` בלי `למשך` נפסל", () => {
  assert.equal(declaresRiseInText(twin("121", "39.9 ₪ ב-13 מחזורי החיוב הראשונים")), true);
});

/* ── 2. רשימת המחברים של חלופה 1 בשער התוספת הייתה קצרה מזו של 2 ──── */

/*
 * `MONTHLY_SURCHARGE_PER_LINE` מנתה בחלופה הראשונה `בסך` ו-`של`
 * בלבד, ו-`דמי` הוגבל ל-`שימוש|שכירות`; החלופה השכנה, באותו רגקס,
 * מנתה גם `ע״ס`, נקודתיים, ו-`טיפול`. שלושת הנוסחים חיים בקטלוג:
 * id 36 (`תשלום חודשי ע"ס 64.90 ₪ למנוי`), id 69 (`דמי שימוש
 * חודשיים: 109.90 ₪`), id 53 (`דמי טיפול בהוראת קבע`).
 */
/*
 * ⚠️ id 110 היא הרשומה שבשבילה החלופה הזו נכתבה, והיא עצמה מחזירה
 * `false` — גוף הפונקציה פוסל את ההתאמה בשער מאוחר יותר, וזה היה
 * המצב גם לפני השינוי. מה שנבדק כאן הוא שהנוסח החי שלה לא זז.
 */
test("id 110 — הנוסח החי `בסך של` במקומו, והדגל לא זז", () => {
  assert.match(byId("110").description, /דמי שימוש בסך של 35 ₪ לחודש למנוי/);
  assert.equal(monthlySurchargePerLine(byId("110")), false);
});

test("`ע״ס`, נקודתיים ו-`דמי טיפול` נפסלים כמו `בסך של`", () => {
  for (const sentence of [
    "דמי שימוש בסך של 8 ₪ לחודש למנוי",
    'דמי שימוש ע"ס של 8 ₪ לחודש למנוי',
    "דמי שימוש: 8 ₪ לחודש למנוי",
    "דמי טיפול בסך של 8 ₪ לחודש למנוי",
  ]) {
    const t = twin("121", sentence);
    assert.equal(monthlySurchargePerLine(t), true, sentence);
    assert.equal(isComparable(t, "cellular"), false, sentence);
  }
});

/* ── 3. נבדק ונדחה: `priceForExistingCustomers` בלי עוגן מטבע ─────── */

/*
 * `priceForExistingCustomers` הוא הפוסל **היחיד** של id 69, וההערה
 * שמעליו מצהירה שזה "השער היחיד שאין לו גיבוי משער אחר". הוא עוגן
 * ב-`MONEY`, שדורש טוקן מטבע, בזמן שהקטלוג כן כותב מחירים חודשיים
 * בלי שום סימן מטבע — ולכן נשקלה הרחבה. היא נדחתה: אין בקטלוג החי
 * אף רשומה שמצהירה מחיר ללקוחות קיימים בלי מטבע (id 69 נושאת ₪),
 * כלומר אין מספר שגוי על המסך; ושתי הצורות שנמדדו הרסו את העוגן —
 * האחת תפסה `300` מתוך `wecom300GB 5G` כמחיר, והשנייה הפכה את
 * הלוויין השלילי של סבב 41 (`109.90 שקלול ללקוחות קיימים`) ממסורב
 * למאושר. הבדיקות כאן מקבעות את מה שכן נכון היום.
 */

test("id 69 — הצורה החיה, עם ₪, נפסלת ונשארת מחוץ לבריכה", () => {
  assert.match(byId("69").description, /דמי שימוש חודשיים: 109\.90 ₪ ללקוחות קיימים/);
  assert.equal(priceForExistingCustomers(byId("69")), true);
  assert.equal(isComparable(byId("69"), "cellular"), false);
});

/*
 * ⚠️ מה שנשאר פתוח, ומקובע כאן כדי שיימצא ברענון הבא: הקטלוג באמת
 * כותב מחיר חודשי בלי מטבע, ולכן אותה הצהרה בלי ₪ **אינה** נפסלת.
 */
test("הקטלוג כותב מחיר חודשי בלי מטבע, והשער אינו מכיר את הצורה הזו", () => {
  assert.match(byId("59").description, /35 לחודש בהצטרפות 2 מנויים/);
  assert.match(byId("58").description, /49\.90 לחודש/);
  assert.equal(
    priceForExistingCustomers(twin("121", "דמי שימוש חודשיים: 25 ללקוחות קיימים")),
    false,
  );
});

/* ── 4. אפס תזוזה: הבריכה והבחירה ───────────────────────────────────── */

test("הבריכה: 11 סלולר, 2 בית", () => {
  assert.deepEqual(
    ALL.filter((p) => isComparable(p, "cellular")).map((p) => String(p.id)).sort(),
    ["116", "117", "121", "25", "30", "35", "65", "66", "90", "91", "93"],
  );
  assert.deepEqual(
    ALL.filter((p) => isComparable(p, "home")).map((p) => String(p.id)).sort(),
    ["157", "3"],
  );
});

test("הבחירה בכל מסלול ובכל כמות 1..10 לא זזה", () => {
  assert.equal(String(computeSaving(ALL, "cellular", 1, 300).pick.id), "121");
  for (let lines = 2; lines <= 10; lines++) {
    assert.equal(String(computeSaving(ALL, "cellular", lines, 300).pick.id), "117", `lines=${lines}`);
  }
  for (let lines = 1; lines <= 10; lines++) {
    assert.equal(String(computeSaving(ALL, "home", lines, 300).pick.id), "157", `lines=${lines}`);
  }
});
