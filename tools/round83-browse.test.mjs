/**
 * סבב 83 — הציר השלישי שהוחל על עותק אחד, ושלוש הצהרות שהתיישנו.
 *
 * 1. סבב 82 הוסיף ל-`badges` דידור מול **שם החבילה**, ושבב ה-`type`
 *    שמיד מתחתיו נשאר מדודר מול `badges` ומול ערכי האריחים בלבד.
 *    ids 23 ו-24 (`כשר`, גולן) נושאות `type`, `name` ו-`badges` שכולם
 *    "כשר", והשבב שלהן מושתק **רק במקרה**, דרך `badges.includes(type)`.
 *    הבדיקה מקבעת ששני הצירים חיים.
 *
 * 2. ההערה על שער הפאנל ב-`PackageCard` מנתה את ids 51, 29 ו-100
 *    כ"רשומה שנושאת הטבות בלי `description` ובלי אף שורת פירוט".
 *    הרשומה נכשלת בשני אגפים: ל-51 ו-29 יש `benefits: null` (הן
 *    מעולם לא נשאו הטבות), ומאז ההכרעה על `esim: false` יש להן שורת
 *    פירוט אחת (`eSIM: אינו נתמך`) ולכן פאנל. הרשומה היחידה בלי פאנל
 *    היא id 100, והמונה הנכון הוא 105 מ-106 ולא 103.
 *
 * 3. `promoNoteRises` דולק על **שלוש** רשומות ולא על שתיים: ids 42, 61
 *    ו-23 — ועל 23 כבר כותבת הערה אחרת באותו קובץ (`afterPromoNote`)
 *    שהנוסח שלה פותח במחיר המבצע לפני "לאחר מכן". וענף ה-`period` הוא
 *    20 רשומות, כפי ש-`PackageCard` אומר, ולא 19 כפי ש-`CompareTray`
 *    אמר.
 *
 * ההתנהגות עצמה לא זזה באף אחד מהשלושה: ההצהרות הן הערות, והציר
 * השלישי מושתק היום בזכות `badges` ממילא. **אפס תזוזה במנוע ובמסך.**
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

const CARD = readFileSync(new URL("../src/app/lp/ui/PackageCard.tsx", import.meta.url), "utf8");
const TRAY = readFileSync(new URL("../src/app/lp/ui/CompareTray.tsx", import.meta.url), "utf8");

const badgesOf = (p) =>
  Array.isArray(p.badges) ? p.badges.filter((b) => freeText(b) != null).map(String) : [];

const typeOf = (p) => {
  if (p.category === "electricity") {
    const t = p.spec?.customerType;
    return typeof t === "string" && Object.hasOwn(fmt.CUSTOMER_TYPE_HE, t)
      ? fmt.CUSTOMER_TYPE_HE[t]
      : null;
  }
  return freeText(p.type);
};

test("שבב ה-`type` מדודר מול הכותרת, ולא רק מול `badges`", () => {
  // התנאי בקוד נושא את שלושת הצירים.
  assert.match(CARD, /\{type && type\.trim\(\) !== title\.trim\(\) && !badges\.includes\(type\)/);

  // ids 23 ו-24 הן הרשומות שבהן `type` שווה לכותרת, ועד כה הושתקו
  // רק דרך `badges` — כלומר דרך ציר שרענון יכול להסיר.
  const sameAsTitle = LISTED.filter((p) => {
    const t = typeOf(p);
    return t != null && t.trim() === packageTitle(p).trim();
  }).map((p) => String(p.id));
  assert.deepEqual(sameAsTitle.sort(), ["23", "24"]);
  for (const id of sameAsTitle) {
    const p = LISTED.find((x) => String(x.id) === id);
    assert.ok(badgesOf(p).includes(typeOf(p)), `id=${id} הושתק דרך badges בלבד`);
  }
});

test("אפס תזוזה: הציר החדש אינו מכבה אף שבב שמודפס היום", () => {
  for (const p of LISTED) {
    const type = typeOf(p);
    if (type == null) continue;
    const stats = fmt.cardStats(p);
    const oldGate = !badgesOf(p).includes(type) && !stats.some((s) => s.value === type);
    const newGate = type.trim() !== packageTitle(p).trim() && oldGate;
    assert.equal(newGate, oldGate, String(p.id));
  }
});

test("רשומה אחת בלבד בלי פאנל, והיא id 100", () => {
  const noPanel = LISTED.filter(
    (p) => fmt.detailRows(p).length === 0 && !freeText(p.description) && !freeText(p.benefits),
  ).map((p) => String(p.id));
  assert.deepEqual(noPanel, ["100"]);
  assert.equal(LISTED.length, 106);
  // ההערה נוקבת ב-105 מ-106, ולא ב-103.
  assert.match(CARD, /105 מ-106 הרשומות מדפיסות אותה היום בתוך הפאנל/);
  assert.ok(!CARD.includes("103 מ-106"));
});

test("ids 51 ו-29 אינן ראיה: `benefits: null` ושורת eSIM אחת", () => {
  for (const id of ["51", "29"]) {
    const p = LISTED.find((x) => String(x.id) === id);
    assert.equal(freeText(p.benefits), null, `id=${id} benefits`);
    assert.deepEqual(
      fmt.detailRows(p).map((r) => r.label),
      ["eSIM"],
      `id=${id} rows`,
    );
  }
  // שמונה נושאות הטבות, ולכולן יש גם `description` — זה שער לרענון.
  const carriers = LISTED.filter((p) => freeText(p.benefits)).map((p) => String(p.id));
  assert.equal(carriers.length, 8);
  for (const id of carriers) {
    const p = LISTED.find((x) => String(x.id) === id);
    assert.notEqual(freeText(p.description), null, `id=${id} description`);
  }
});

test("`promoNoteRises` דולק על שלוש רשומות, ושתי ההערות סופרות שלוש", () => {
  const notes = LISTED.map((p) => [p, fmt.promoRise(p)]).filter(([, r]) => r?.kind === "note");
  assert.equal(notes.length, 11);
  const rising = notes
    .filter(([p, r]) => fmt.promoNoteRises(p, r.note))
    .map(([p]) => String(p.id))
    .sort((a, b) => Number(a) - Number(b));
  assert.deepEqual(rising, ["23", "42", "61"]);
  assert.match(CARD, /ולא לשלוש\n\s*\* הנותרות: ids 42 \("אחרי שנתיים 69\.9" מעל ₪39\.9\), 61/);
  assert.match(TRAY, /ולשמונה מ-11 רשומות ה-`note`/);
  assert.match(TRAY, /\(ids 42, 61, 23/);
});

test("ענף ה-`period` הוא 20 בשני הקבצים", () => {
  const periods = LISTED.filter((p) => fmt.promoRise(p)?.kind === "period");
  assert.equal(periods.length, 20);
  assert.match(TRAY, /"לא דווח שינוי" על 20\n \* חבילות שכן דיווחו/);
  assert.ok(!TRAY.includes('"לא דווח שינוי" על 19'));
});
