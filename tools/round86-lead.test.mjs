/**
 * סבב 86 — מסלול הליד: השדה שנדחה מסומן, והקטגוריה מוקלדת ברוחב שהשרת מקבל.
 *
 * שני ממצאים באפס תזוזה במספרים.
 *
 * **1. הטופס הודיע על שגיאה ולא סימן את השדה.** `state.message` מגיע
 * כ-`role="alert"` ומוכרז, אבל שלושת הפקדים ב-`LeadForm` נשארו
 * `border-lp-line` רגיל ובלי `aria-invalid` — כלומר מי שהקליד `0541234`,
 * שמע "מספר טלפון לא תקין" ועשה Tab, לא יכול היה לדעת איזה משלושתם
 * נדחה. במחשבון זה כבר מתוקן (`SavingsCalculator.tsx`: `aria-invalid`
 * לצד `text-lp-rise`, וההערה שם מנמקת מילה במילה "קורא מסך שמע את
 * ההודעה אבל לא ידע שהשדה עצמו שגוי") — בשדה אחד בלבד מתוך ארבעה בדף.
 * `actions.ts` מחזיר עכשיו `field`, ו-`LeadForm` מסמן לפיו.
 *
 * **2. `category` הוקלד רחב מרשימת הקבלה של השרת.** `parseCategory`
 * מאמת מול `LANDING_CATEGORIES` — חמישה מפתחות — ואילו הפרופ של
 * `LeadForm`, `site.ts` ו-`crmCategory` הוקלדו ב-`LeadCategoryKey`,
 * שהוא שבעה (`triple` ו-`recycled` בנוסף). השדה מרונדר כ-
 * `<input type="hidden">`, ולכן קורא שהיה מעביר `category="triple"`
 * היה מקמפל נקי והגולש היה מקבל "נא לבחור מה מעניין אותך" מול טופס
 * שאין בו שום פקד לבחור בו קטגוריה — מבוי סתום בלי דרך לתקן.
 * `LandingCategoryKey` סוגר את זה בקומפילציה.
 *
 * ⚠️ `actions.ts` **אינו ניתן לייבוא** תחת `node --test`: הוא מושך
 * `src/app/(app)/_revalidate.ts` שמייבא `server-only`, וההרצה נופלת
 * ב-`MODULE_NOT_FOUND`. לכן הצד ההצהרתי של ממצא 1 נבדק על המקור,
 * והצד שכן רץ (רשימת הקטגוריות מול הטיפוס) נבדק בהרצה.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel) =>
  readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), "utf8");

const ACTIONS = read("src/app/lp/actions.ts");
const FORM = read("src/app/lp/ui/LeadForm.tsx");

const cfg = await import("../src/app/lp/config.ts");
const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");

test("כל אימות שיש לו פקד מחזיר את שם השדה שנדחה", () => {
  // שלוש השגיאות שיש להן פקד בטופס, עם מילת המפתח שהן מסמנות.
  const tagged = [
    ['fail("נא למלא שם מלא"', '"name"'],
    ['fail("השם ארוך מדי"', '"name"'],
    ['fail("מספר טלפון לא תקין', '"phone"'],
    ['fail("יש לאשר יצירת קשר', '"consent"'],
  ];
  for (const [anchor, field] of tagged) {
    const at = ACTIONS.indexOf(anchor);
    assert.notEqual(at, -1, `האימות נעלם מהקובץ: ${anchor}`);
    const line = ACTIONS.slice(at, ACTIONS.indexOf("\n", at));
    assert.ok(
      line.includes(field),
      `האימות אינו מסמן את השדה שנדחה (${field}): ${line.trim()}`,
    );
  }
});

test("שגיאה שאין לה פקד אינה מסמנת שדה שרירותי", () => {
  // `category` הוא שדה מוסתר, וכפילות/תקלת שמירה אינן של שדה כלל.
  const untagged = [
    'fail("נא לבחור מה מעניין אותך"',
    'fail("נשלחו יותר מדי פניות',
    'fail("שגיאה זמנית בשמירת הפנייה',
  ];
  for (const anchor of untagged) {
    const at = ACTIONS.indexOf(anchor);
    assert.notEqual(at, -1, `האימות נעלם מהקובץ: ${anchor}`);
    const line = ACTIONS.slice(at, ACTIONS.indexOf("\n", at));
    for (const field of ['"name"', '"phone"', '"consent"']) {
      assert.ok(!line.includes(field), `שגיאה שאינה של שדה סומנה כ-${field}: ${line.trim()}`);
    }
  }
});

test("`LandingErrorField` מונה בדיוק את שלושת הפקדים שהטופס יכול לסמן", () => {
  const at = ACTIONS.indexOf("export type LandingErrorField");
  assert.notEqual(at, -1);
  const decl = ACTIONS.slice(at, ACTIONS.indexOf(";", at));
  assert.deepEqual(
    [...decl.matchAll(/"([a-z]+)"/g)].map((m) => m[1]).sort(),
    ["consent", "name", "phone"],
  );
});

test("שלושת הפקדים ב-LeadForm קוראים את הסימון", () => {
  for (const field of ["name", "phone", "consent"]) {
    assert.ok(
      FORM.includes(`invalid("${field}")`),
      `הפקד ${field} אינו מקבל aria-invalid כשהשרת פסל אותו`,
    );
  }
  // ולשני השדות עם מסגרת יש גם מקביל חזותי, לא רק הכרזה לקורא מסך.
  for (const field of ["name", "phone"]) {
    assert.ok(
      FORM.includes(`errorField === "${field}" ? " border-lp-rise" : ""`),
      `הפקד ${field} מסומן לקורא מסך בלבד, בלי מקביל חזותי`,
    );
  }
  assert.ok(FORM.includes('errorField === "consent" ? "font-medium text-lp-rise"'));
  // ההודעה עצמה היא יעד ה-`aria-describedby`, ולכן היא חייבת `id`.
  assert.ok(FORM.includes("id={errorId}"));
  // ו-`undefined` ולא `false`: `aria-invalid="false"` על כל שדה הוא רעש.
  assert.ok(!FORM.includes('"aria-invalid": false'));
});

test("רשימת הקטגוריות של הדף היא בדיוק חמשת המפתחות שהטיפוס מתיר", () => {
  assert.deepEqual(
    cfg.LANDING_CATEGORIES.map((c) => c.key),
    ["mobile", "internet", "tv", "electricity", "general"],
  );
});

test("`crmCategory` אינה מחזירה מפתח שהשרת ידחה, על אף אחת מ-109 הרשומות", () => {
  const allowed = new Set(cfg.LANDING_CATEGORIES.map((c) => c.key));
  for (const pkg of basePackages()) {
    const key = cfg.crmCategory(pkg);
    assert.ok(allowed.has(key), `id ${pkg.id} מחזירה קטגוריה שהשרת ידחה: ${key}`);
  }
});

test("`site.ts` ו-`LeadForm` מוקלדים בטיפוס הצר ולא ב-`LeadCategoryKey`", () => {
  assert.ok(read("src/app/lp/site.ts").includes("lead: LandingCategoryKey;"));
  assert.ok(FORM.includes("category?: LandingCategoryKey;"));
  assert.ok(!FORM.includes("LeadCategoryKey"));
});
