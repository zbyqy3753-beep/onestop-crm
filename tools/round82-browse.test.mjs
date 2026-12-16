/**
 * סבב 82 — שבב שחוזר מילה במילה על שם החבילה, והמכנה שהתיישן.
 *
 * 1. `PackageCard` מדדר את שבב ה-`type` מול `badges` ומול ערכי האריחים,
 *    ואף אחד משני המשטחים לא נבדק מול **שם החבילה** שמודפס שתי שורות
 *    מתחת. ids 23 ו-24 (`כשר`, גולן) מוסרות `badges: ["כשר"]`,
 *    `type: "כשר"` ו-`name: "כשר"`: הגולש ראה שבב "כשר" ומיד מתחתיו
 *    כותרת "כשר". הבדיקה מקבעת שאלה שתי הרשומות היחידות שהשבב שלהן
 *    נופל, ושלא נוצרה בכך רשומה בלי שום עובדה על הכרטיס.
 *
 * 2. שלוש הערות (`PackageCard` ×2, `CompareTray` ×1) הצהירו "19 מסלולי
 *    חשמל". `listable` פוסלת את id 144, ולכן המסך מגיש 18 — וזה גם מה
 *    שכל שמונה האזכורים ב-`CatalogBrowser` אומרים. הספירה המהותית
 *    (18 מתוך 18 מושתקים, 10 עם `מה ההנחה כוללת`) נכונה; רק המכנה
 *    שגוי. אותה מחלקה שסבב 81 סגר.
 *
 * אפס תזוזה במנוע: הבריכה והבחירה אינן נוגעות בשבבים.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const { basePackages, listable, packageTitle, freeText } = await import(
  "../src/app/lp/catalog/catalog.ts",
);
const fmt = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const LISTED = listable(PKGS);

const badgesOf = (p) =>
  Array.isArray(p.badges) ? p.badges.filter((b) => freeText(b) != null).map(String) : [];

test("שבב שחוזר על כותרת הכרטיס — שתי רשומות בלבד, ושתיהן זהות לשם", () => {
  const dupes = LISTED.filter((p) =>
    badgesOf(p).some((b) => b.trim() === packageTitle(p).trim()),
  ).map((p) => String(p.id));
  assert.deepEqual(dupes, ["23", "24"]);
  for (const id of dupes) {
    const p = LISTED.find((x) => String(x.id) === id);
    // הכותרת עצמה מוסרת את העובדה, ולכן אין כאן נתון שנעלם מהמסך.
    assert.equal(packageTitle(p), "כשר");
    // ושבב ה-`type` ממילא מושתק כאן דרך `badges.includes(type)` —
    // הסינון אינו יוצר כפילות חדשה במקומו.
    assert.ok(badgesOf(p).includes(String(p.type)));
  }
});

test("אף כרטיס אינו מאבד את כל שבביו בלי עובדה אחרת על המסך", () => {
  for (const p of LISTED) {
    const kept = badgesOf(p).filter((b) => b.trim() !== packageTitle(p).trim());
    if (kept.length === badgesOf(p).length) continue;
    assert.ok(packageTitle(p).trim().length > 0, String(p.id));
    assert.ok(fmt.cardStats(p).length > 0, String(p.id));
  }
});

test("מסלולי החשמל שהמסך מגיש — 18, וזה המכנה שההערות נוקבות בו", () => {
  const raw = PKGS.filter((p) => p.category === "electricity");
  const listed = LISTED.filter((p) => p.category === "electricity");
  assert.equal(raw.length, 19);
  assert.equal(listed.length, 18);
  assert.deepEqual(
    raw.filter((p) => !listed.some((x) => x.id === p.id)).map((p) => String(p.id)),
    ["144"],
  );
  // ההשתקה עצמה (18 מתוך 18) נמדדת ב-`CatalogBrowser` ובהערה שליד
  // השבב; כאן נקבע המכנה בלבד, כי שחזור מיפוי `CUSTOMER_TYPE_HE` בתוך
  // הבדיקה היה מקבע עותק שני של אותה לוגיקה.
  // ואף הערה בקבצים האלה אינה נוקבת עוד ב-19 כמכנה של מה שמוצג.
  for (const file of ["src/app/lp/ui/PackageCard.tsx", "src/app/lp/ui/CompareTray.tsx"]) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.equal(/מתוך 19 (?:מסלולי|רשומות)/.test(text), false, file);
  }
});
