/**
 * סבב 88 — כפתור השליחה במצב "שולח…" היה לבן על תכלת-אפור, 1.29:1.
 *
 * `btnPrimary` נושא `text-lp-ink-invert`, והענף של `pending` הוסיף
 * `text-lp-ink-2` **על גביו**. בטיילווינד מכריע סדר ה-CSS ולא סדר
 * המחרוזת, ו-ב-`globals.css` `--color-lp-ink-invert` מוצהר אחרי
 * `--color-lp-ink-2` — ולכן `.text-lp-ink-invert` נפלט אחרון ומנצח.
 * התוצאה: הרקע כן התחלף ל-`lp-surface-3` (#dce4ea, מוצהר אחרי
 * `lp-brand` ולכן מנצח בכיוון הנגדי) והטקסט נשאר לבן — 1.29:1, גרוע
 * מ-1.85:1 שההערה בקובץ מתעדת כבאג שתוקן. התיקון ההוא החליף רק רקע.
 *
 * זה בדיוק בחלון ה-pending הארוך ביותר בדף (בדיקת כפילות, כתיבה
 * למסד, שתי התראות), כלומר בדיוק כשהגולש צריך לקרוא שהלחיצה נקלטה.
 *
 * ה-CTA של המחשבון אינו סובל מזה מפני שהוא **טרנרי שמחליף** את שני
 * הצבעים ואין לו בסיס צבוע; כאן הבסיס משותף ל-`<a>` ול-`<Link>`.
 * התיקון הוא `replace` על התווית בבסיס — אותו דפוס ש-`fieldClass`
 * משתמש בו בקובץ הזה.
 *
 * הבדיקה הצהרתית: `LeadForm.tsx` הוא רכיב `"use client"` של Next
 * ואינו ניתן לייבוא תחת `node --test` (ראה `round86-lead`).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel) =>
  readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), "utf8");

const FORM = read("src/app/lp/ui/LeadForm.tsx");
const BUTTON = read("src/app/lp/ui/button.ts");
const CSS = read("src/app/globals.css");

test("`btnPrimary` עדיין נושא את התווית שהענף דורס — ה-`replace` אינו שקט", () => {
  assert.match(BUTTON, /export const btnPrimary[\s\S]*?text-lp-ink-invert/);
});

test("מצב `pending` מחליף את צבע הטקסט ולא רק את הרקע", () => {
  const cls = FORM.slice(FORM.indexOf("className={`${"), FORM.indexOf('{pending ? "שולח'));
  assert.match(cls, /btnPrimary\.replace\("text-lp-ink-invert", "text-lp-ink-2"\)/);
  // ומחרוזת המחלקות של הענף אינה נושאת עוד תווית טקסט בעצמה: לו נשאה,
  // היא הייתה יושבת על `btnPrimary` שכבר צבוע, והסדר ב-CSS היה מכריע.
  assert.ok(
    !cls.includes('"cursor-not-allowed bg-lp-surface-3 text-lp-ink-2'),
    "text-lp-ink-2 נוסף על בסיס צבוע במקום להחליף אותו",
  );
  assert.ok(cls.includes('"cursor-not-allowed bg-lp-surface-3 hover:bg-lp-surface-3"'));
});

test("סדר ההצהרה ב-`@theme` הוא מה שהופך את ההוספה לדריסה הפוכה", () => {
  // זה הנימוק עצמו: ink-invert אחרי ink-2 (הטקסט היה נשאר לבן),
  // surface-3 אחרי brand (הרקע כן התחלף).
  const at = (name) => CSS.indexOf(`--color-${name}:`);
  assert.ok(at("lp-ink-2") > -1 && at("lp-ink-invert") > at("lp-ink-2"));
  assert.ok(at("lp-brand") > -1 && at("lp-surface-3") > at("lp-brand"));
});
