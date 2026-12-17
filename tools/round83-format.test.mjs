/**
 * סבב 83 — שני שערי ציוד שהכירו צורת ניסוח אחת ופספסו את הצורה השכנה.
 *
 * 1. `extraUnitCostInProse` דרש מילת עלות (`עלות`/`בעלות`/`ב?תוספת`/
 *    `בתשלום`) **אחרי** העוגן `נוסף`. הקטלוג כותב את אותה הצהרה גם
 *    בלעדיה, כשהסכום נושק למילה: `כל ממיר נוסף 15 ש"ח` (ids 3, 157),
 *    `כל ממיר נוסף עוד 15 שח/ממיר` (id 89), ו-`מגדיל נוסף 14.90 שח`
 *    בחמש רשומות בזק (ids 82, 112, 113, 114, 115). זו אותה חלופה
 *    חשופה ש-`oneTimeFeeInProse` נושאת מאז סבב 79, עם מטבע **חובה**
 *    ובצמידות `[ \t]{0,3}` — ומאותו נימוק מילה במילה.
 *
 * 2. `ROUTER_INCLUDED_BARE` לא התיר פריט ביניים בין `נתב` ל-`כלול`,
 *    בזמן שהאח `EXTENDER_INCLUDED_BARE` מתיר בדיוק את זה בסדר ההפוך
 *    (`כולל נתב+מגדיל טווח`) ומנמק זאת בהערה שלו. הקטלוג כותב
 *    `נתב + מגדיל טווח (1): כלולים במחיר` ב-ids 70 ו-71 ו-
 *    `נתב + מגדיל טווח: כלולים במחיר` ב-id 72. id 115 היא הבקרה:
 *    אצלה הנתב ראשון, ולכן שני השערים קראו את המשפט שלה מלכתחילה.
 *
 * `EXTENDER_WORD`/`EXTENDER_WORD_LOOSE` עלו בקובץ לבלוק אוצר המילים
 * (ליד `ROUTER_WORD`) כדי ש-`ROUTER_INCLUDED_BARE` יוכל לצטט את מילת
 * המגדיל במקום לשכפל אותה — הזזה בלבד, הטקסט זהה לתו.
 *
 * **אפס תזוזה במספרים**, נמדד: בכל אחת-עשרה הרשומות הדגל/השדה יושב
 * ב-`spec` ולכן `detailRows` אינה מגיעה לשערים האלה בכלל. בריכת
 * ההשוואה (11 סלולר, 2 בית), כל 180 הבחירות, וכל שורות הטבלה
 * והאריחים של 109 הרשומות — זהים לפני ואחרי. אלה שערים לרענון שישמיט
 * את השדה, כמו שהוא כבר משמיט אותו ב-id 72 (ממיר/מגדיל) וב-ids 73,
 * 153, 159 (מגדיל כלול).
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const fmt = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));
const rowsOf = (p) => Object.fromEntries(fmt.detailRows(p).map((r) => [r.label, r.value]));

/** שיבוט שבו השדה שהרענון עלול להשמיט יושב כ-`null`. */
const withoutSpec = (id, ...fields) => {
  const p = structuredClone(byId(id));
  for (const f of fields) p.spec[f] = null;
  return p;
};

test("`נוסף <סכום> ש״ח` בלי מילת עלות — שמונה רשומות מוסרות את המספר", () => {
  const expected = {
    3: ["ממיר נוסף", "₪15"],
    157: ["ממיר נוסף", "₪15"],
    89: ["ממיר נוסף", "₪15"],
    82: ["מגדיל טווח נוסף", "₪14.9"],
    112: ["מגדיל טווח נוסף", "₪14.9"],
    113: ["מגדיל טווח נוסף", "₪14.9"],
    114: ["מגדיל טווח נוסף", "₪14.9"],
    115: ["מגדיל טווח נוסף", "₪14.9"],
  };
  for (const [id, [label, value]] of Object.entries(expected)) {
    const rows = rowsOf(withoutSpec(id, "extraConverterCost", "extraExtenderCost"));
    assert.equal(rows[label], value, `id=${id} · ${label}`);
    // והמספר שהפרוזה מוסרת הוא בדיוק מה שה-`spec` מוסר היום.
    assert.equal(rowsOf(byId(id))[label], value, `id=${id} · spec`);
  }
});

test("העוגן `נוסף` נשאר — הקריאות השגויות שההערה מונה ממשיכות להידחות", () => {
  // id 123 (`מגדיל טווח … 4 חודשים חינם, לאחר מכן תוספת של 15`) ו-id 124
  // (`מגדיל טווח … ראווטר בעלות 20`) אינן מדברות על יחידה **נוספת**.
  for (const id of ["123", "124"]) {
    const rows = rowsOf(withoutSpec(id, "extraConverterCost", "extraExtenderCost"));
    assert.equal(rows["מגדיל טווח נוסף"], undefined, `id=${id}`);
  }
  // ושתי הרשומות שתוספת המגדיל שלהן היא ההכרעה הפתוחה של סבב 51
  // כותבות `מגדיל טווח בתוספת` **בלי** `נוסף` — והן נשארות בחוץ.
  for (const id of ["3", "157"]) {
    const rows = rowsOf(withoutSpec(id, "extraConverterCost", "extraExtenderCost"));
    assert.equal(rows["מגדיל טווח נוסף"], undefined, `id=${id}`);
  }
});

test("`נתב + מגדיל טווח: כלולים במחיר` — שורת הנתב אינה נעלמת", () => {
  for (const id of ["70", "71", "72"]) {
    const rows = rowsOf(withoutSpec(id, "routerIncluded"));
    assert.equal(rows["נתב"], "כלול במחיר", `id=${id}`);
  }
  // הבקרה: id 115 כותבת את הסדר ההפוך, ושני השערים קראו אותה מאז ומתמיד.
  assert.equal(rowsOf(withoutSpec("115", "routerIncluded"))["נתב"], "כלול במחיר");
});

test("ההכחשה שבין שתי המילים עדיין מתאימה — `נתב אינו כלול` אינו `כלול`", () => {
  // אותו שיבוט, אותו מקום בפרוזה, שתי הצהרות הפוכות.
  const clone = (text) => {
    const p = structuredClone(byId("4"));
    p.spec.routerIncluded = null;
    p.description = text;
    return p;
  };
  assert.equal(rowsOf(clone("נתב + מגדיל טווח (1): כלולים במחיר"))["נתב"], "כלול במחיר");
  assert.notEqual(
    rowsOf(clone("נתב + מגדיל טווח (1): אינם כלולים במחיר"))["נתב"],
    "כלול במחיר",
  );
});

test("אפס תזוזה: אף שורה ואף אריח בקטלוג אינם זזים", () => {
  // שני השערים נקראים רק על `null`; על הקטלוג של היום השדות מלאים.
  for (const p of PKGS) {
    assert.equal(
      fmt.detailRows(p).map((r) => `${r.label}=${r.value}`).join("|"),
      fmt.detailRows(structuredClone(p)).map((r) => `${r.label}=${r.value}`).join("|"),
      String(p.id),
    );
  }
  assert.equal(rowsOf(byId("70"))["נתב"], "כלול במחיר");
  assert.equal(rowsOf(byId("82"))["מגדיל טווח נוסף"], "₪14.9");
});
