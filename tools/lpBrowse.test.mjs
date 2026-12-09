import assert from "node:assert/strict";
import Module from "node:module";
import { test } from "node:test";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  basePackages,
  byCategory,
  hasKnownAfterPrice,
  listable,
} from "../src/app/lp/catalog/catalog.ts";
import { familyPriceOnly, requiresMultipleLines } from "../src/app/lp/catalog/savings.ts";
import {
  discountIsCapped,
  discountScope,
  headlineValue,
  priceNote,
  promoRise,
  usableLineTiers,
} from "../src/app/lp/catalog/format.ts";

/*
 * ⚠️ `src/app/lp/actions.ts` מוחלף בבדיקה, ולא מתוך נוחות: הוא מודול
 * `"use server"` שמשרשר את שכבת ה-DB (`src/server/repositories`), שבה
 * יש `await` ברמת המודול — צורה ש-tsx אינו יכול לקמפל ל-CJS, ולכן
 * עצם ה**ייבוא** של `CatalogBrowser` נפל כאן. שרשרת הייבוא היא
 * `CatalogBrowser → PackageCard → LeadForm → ../actions`, ואף אחד
 * מהרכיבים שנבדקים כאן אינו קורא ל-Server Action. ההחלפה מצומצמת
 * למודול הזה בלבד, כדי שכל השאר — `PackageCard`, `format`, `savings`,
 * הקטלוג עצמו — יישאר הקוד האמיתי.
 */
const loadModule = Module._load;
Module._load = function (request, parent, isMain) {
  if (/(^|[\\/])actions(\.ts)?$/.test(request)) {
    return { __esModule: true, submitLandingLead: async () => ({ ok: true }) };
  }
  return loadModule.call(this, request, parent, isMain);
};

const {
  CatalogBrowser,
  catalogResults,
  matchesFilters,
  priceBoundsOf,
  providerFacets,
  resolveMaxPrice,
  sortCatalog,
  typeFacets,
} = await import("../src/app/lp/ui/CatalogBrowser.tsx");

/*
 * ⚠️ התקרה ה**מיושבת**, כמו ברכיב (`effectiveMaxPrice`) — ולא
 * הגולמית. שני המונים שמתחת מודדים "מה הלחיצה מחזירה", ולחיצה
 * מרנדרת את הרשימה אחרי ההצמדה `Math.max(maxPrice, bounds.min)`
 * שנוספה בסבב 64; קריאה בתקרה הגולמית מודדת רשימה שהמסך אינו
 * מציג. התיקון הזה נדרש בסבב 67, כשהמונים עברו להיספר במדרגה
 * שהמסך נחתך בה (`valueMaxPrice`): `cellular` בתקרה ₪21.9 עם
 * `partner` הצהיר 1 — החבילה שהלחיצה באמת מציגה — בזמן
 * שהמדידה הגולמית החזירה 0.
 */
function shownResults(pkgs, f, sort) {
  const eff = resolveMaxPrice(
    priceBoundsOf(pkgs.filter((p) => matchesFilters(p, f, "maxPrice"))),
    f.maxPrice,
  );
  return catalogResults(pkgs, { ...f, maxPrice: eff }, sort);
}
const { CatalogTabs } = await import("../src/app/lp/ui/CatalogTabs.tsx");
const { CompareSheet, compareCheckboxId } = await import("../src/app/lp/ui/CompareTray.tsx");
const { PackageCard } = await import("../src/app/lp/ui/PackageCard.tsx");

/** בריחת תווים ב-attribute, כפי ש-React כותב אותה. */
function escapeAttr(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/*
 * ⚠️ עיון בקטלוג — המסננים, המונים, המיון וטבלת ההשוואה — מול
 * **הקטלוג האמיתי** (`packages.json`), בדיוק כמו `catalog.test.mjs`.
 *
 * ⚠️ הרכיבים נבדקים ברינדור אמיתי (`renderToStaticMarkup`) ולא בהשוואת
 * מחרוזות שנבנו ביד: כל שלושת הבאגים שהקובץ הזה חוסם היו **בפלט** —
 * מספר שהודפס בלי ההסתייגות שהכרטיס שלידו מדפיס, ריפוד שחסר בגיליון
 * הנייד, וסדר שהיפוך קומפרטור הפך על פיו.
 */

const ALL = listable(basePackages());
const NONE = { providers: [], types: [], maxPrice: null };

/* חבילה סינתטית — לשערים שהקטלוג של היום אינו מגיע אליהם. */
function fakePackage(id, price, extra = {}) {
  return {
    id,
    slug: `p-${id}`,
    category: "cellular",
    categoryHe: "סלולר",
    name: `חבילה ${id}`,
    type: "5G",
    badges: [],
    recommended: false,
    provider: { slug: "x", name: "X", logo: "x.png", raw: null },
    description: null,
    benefits: null,
    crmOrderUrl: "",
    priceAfterPromoNote: null,
    priceModel: "monthly",
    price,
    priceAfterPromo: null,
    spec: {
      dataGb: null,
      unlimitedData: false,
      minutes: null,
      sms: null,
      intlMinutes: null,
      simCost: null,
      connectionFee: null,
      transferFee: null,
      esim: false,
      kosher: false,
      fiveG: true,
      lineTiers: null,
    },
    ...extra,
  };
}

function fakeElectricity(id, discountPercent, extra = {}) {
  return {
    id,
    slug: `e-${id}`,
    category: "electricity",
    categoryHe: "חשמל",
    name: `מסלול ${id}`,
    type: "חשמל",
    badges: [],
    recommended: false,
    provider: { slug: "x", name: "X", logo: "x.png", raw: null },
    description: null,
    benefits: null,
    crmOrderUrl: "",
    priceAfterPromoNote: null,
    priceModel: "discount",
    price: null,
    priceAfterPromo: null,
    discountPercent,
    rawPriceField: null,
    spec: {
      discountPercent,
      allHours: true,
      hoursText: null,
      customerType: "private",
      commitment: null,
      smartMeterRequired: null,
      maxMonthlyBill: null,
    },
    ...extra,
  };
}

/* ────────────────────────────────────────────────────────────────────
 * 1. טבלת ההשוואה והכרטיס אומרים את אותו דבר על אותו מחיר
 * ──────────────────────────────────────────────────────────────────── */

/*
 * ⚠️ הפער שהבדיקות האלה חוסמות: שער שנוסף ל-`PackageCard` ולא לטבלה.
 * זה קרה כאן ארבע פעמים (ראה `discountIsCapped`, `priceNote`), ולכן
 * הנעילה היא על הפלט המרונדר של הטבלה ולא על `format.ts` לבדו —
 * `priceNote` יכולה להיות נכונה בזמן שהטבלה אינה מדפיסה אותה בכלל.
 * תשע חבילות בקטלוג של היום נושאות הסתייגות כזו.
 */
/*
 * ⚠️ ובלי מי שמסרה מדרגות כמות (סבב 40). `familyPriceOnly` נתפס על
 * המילה "משפחתי" שבשם, ו-id 36 (`lineTiers: [{2, 39.9}, {3, 34.9}]`)
 * קיבלה הסתייגות שטוחה — "משני מנויים ומעלה" — לצד שורת מדרגות על
 * אותו כרטיס שאומרת שקו אחד משלם 39.9 בדיוק כמו שניים. הרשומה
 * שמסרה מדרגות אומרת את המחיר שלה במספרים, וזו הסיבה שאין לה
 * הסתייגות לבדוק. ראה `priceNote` ב-`format.ts`.
 */
const CONDITIONED = ALL.filter(
  (p) =>
    p.category !== "electricity" &&
    p.price != null &&
    usableLineTiers(p).length === 0 &&
    (requiresMultipleLines(p) || familyPriceOnly(p)),
);

function sheetMarkup(items) {
  return renderToStaticMarkup(React.createElement(CompareSheet, { items, onClose() {} }));
}

test("השוואה: הקטלוג עדיין נושא חבילות שהמחיר שלהן מותנה בכמות מנויים", () => {
  // אם רענון מסיר את כולן, הבדיקות שמתחת הופכות לריקות — וזה צריך להיאמר.
  assert.ok(
    CONDITIONED.length >= 5,
    `צפויות לפחות 5 חבילות עם מחיר מותנה, נמצאו ${CONDITIONED.length}`,
  );
});

test("השוואה: מחיר מותנה בכמות מנויים נושא את ההסתייגות גם בטבלה", () => {
  const flat = ALL.find(
    (p) => p.category === "cellular" && p.price != null && priceNote(p)?.value == null,
  );
  assert.ok(flat, "לא נמצאה חבילה סלולרית עם מחיר שטוח");

  /*
   * ⚠️ סבב 42: שער הנוסח לבדו אינו עוד חזקה לכך שהכרטיס מדפיס
   * הסתייגות. `priceNote` משתקת כשהרשומה מסרה שהמחיר המוצג
   * הוא דווקא מחיר המנוי הבודד — id 42 הוא המקרה (₪39.9 הוא
   * המחיר למנוי בודד, והמחיר המותנה בכמות הוא ₪30) — ולכן
   * ההסתייגות שלו ירדה במכוון משני המשטחים גם יחד.
   *
   * מה שהבדיקה שומרת עליו לא השתנה: כל הסתייגות שהכרטיס
   * מדפיס מודפסת גם בטבלה. רשומה שהכרטיס שותק עליה אינה
   * דורשת שום דבר מהטבלה, והמונה מתחת מוודא שלא נשארה בדיקה ריקה.
   */
  const missing = [];
  let checked = 0;
  for (const p of CONDITIONED) {
    const note = priceNote(p)?.value;
    if (!note) continue;
    checked += 1;
    const html = sheetMarkup([p, flat]);
    if (!html.includes(note)) missing.push(p.id);
  }
  assert.ok(checked >= 5, `צפויות לפחות 5 הסתייגויות לבדיקה, נבדקו ${checked}`);

  assert.deepEqual(
    missing,
    [],
    `חבילות שהטבלה מדפיסה את המחיר שלהן בלי ההסתייגות שהכרטיס מדפיס: ${missing.join(", ")}`,
  );
});

test("השוואה: מחיר שטוח אינו מקבל הסתייגות מומצאת", () => {
  const flat = ALL.filter(
    (p) => p.category === "cellular" && p.price != null && priceNote(p)?.value == null,
  ).slice(0, 2);
  assert.equal(flat.length, 2);
  const html = sheetMarkup(flat);
  assert.ok(!html.includes("מותנה בכמות המנויים"));
  assert.ok(!html.includes("משני מנויים ומעלה"));
});

test("השוואה: ההסתייגות המחמירה קודמת — מינימום חוזי לפני מסלול משפחתי", () => {
  // id 16 נושא את שתי ההצהרות ("3 קווים ב 92.70" וגם "משפחתי"); הכרטיס
  // בוחר בראשונה, והטבלה חייבת לבחור באותה.
  const both = ALL.filter((p) => requiresMultipleLines(p) && familyPriceOnly(p));
  assert.ok(both.length > 0, "לא נמצאה חבילה שנושאת את שתי ההצהרות");
  for (const p of both) {
    assert.equal(priceNote(p)?.value, "המחיר מותנה בכמות המנויים בחבילה", `id ${p.id}`);
  }
});

test("השוואה: מסלול חשמל אינו מקבל הסתייגות על כמות מנויים", () => {
  const e = byCategory(ALL, "electricity");
  for (const p of e) {
    const v = priceNote(p)?.value ?? "";
    assert.ok(!v.includes("מנויים"), `id ${p.id}: ${v}`);
  }
  const html = sheetMarkup(e.slice(0, 2));
  assert.ok(html.includes("שיעור ההנחה"));
  assert.ok(!html.includes("מותנה בכמות המנויים"));
});

/*
 * ⚠️ בנייד חלון ההשוואה הוא גיליון שנצמד לתחתית המסך, ולכן הוא זקוק
 * לריפוד הגזרה הבטוחה — אותו תיקון שנעשה ב-`lp.css` לשורש הדף
 * ובסרגל ההשוואה עצמו, ונשאר פתוח דווקא בחלון שמעל שניהם.
 */
test("השוואה: גיליון הנייד מפנה מקום לגזרה הבטוחה", () => {
  const html = sheetMarkup(byCategory(ALL, "cellular").slice(0, 2));
  assert.match(html, /env\(safe-area-inset-bottom\)/);
});

/*
 * ⚠️ שורת המחיר בטבלה מול המספר הגדול שבכרטיס. הטבלה בנתה את
 * המחרוזת בעצמה בעוד הכרטיס עבר ל-`headlineValue`, ולכן `price: 0`
 * היה "₪0" בטבלה מול "—" בכרטיס ו-`discountPercent: null` היה
 * "null% הנחה" מול "—" — אותה רשומה בשני ערכים, זה לצד זה.
 */
function priceCells(html) {
  const tbody = html.slice(html.indexOf("<tbody>"));
  const row = tbody.slice(0, tbody.indexOf("</tr>"));
  return [...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1]);
}

test("השוואה: שורת המחיר מדפיסה בדיוק את המספר שהכרטיס מדפיס", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const partner = pkgs[pkgs.length - 1];
    for (const p of pkgs) {
      const cells = priceCells(sheetMarkup([p, partner]));
      const expected =
        cat === "electricity"
          ? `${discountIsCapped(p) ? "עד " : ""}${headlineValue(p)} הנחה`
          : headlineValue(p);
      assert.equal(cells[0], expected, `${cat}/${p.id}`);
    }
  }
});

test("השוואה: רשומה פגומה אינה מודפסת כמחיר אפס או כ-null אחוז", () => {
  const broken = fakePackage("zero", 0);
  const flat = fakePackage("flat", 49.9);
  assert.deepEqual(priceCells(sheetMarkup([broken, flat])), ["—", "₪49.9"]);

  const nullDiscount = fakeElectricity("null-pct", null);
  const real = fakeElectricity("real", 20);
  assert.deepEqual(priceCells(sheetMarkup([nullDiscount, real])), ["—", "20% הנחה"]);
});

test("השוואה: 'עד' על הנחה מדורגת, כמו בכרטיס", () => {
  const capped = fakeElectricity("capped", 10, {
    description: 'הנחה של עד 10% עד 149 ש"ח',
  });
  assert.ok(discountIsCapped(capped), "הרשומה הסינתטית אינה נקראת כתקרה");
  const flatPct = fakeElectricity("flat-pct", 6);
  assert.deepEqual(priceCells(sheetMarkup([capped, flatPct])), ["עד 10% הנחה", "6% הנחה"]);
});

/*
 * ⚠️ שורת "אחרי ההטבה" מול `hasKnownAfterPrice` — אותו שדה, אותה
 * קריאה. הענף האחרון של התא נפל ל-"לא דווח שינוי" על כל מה שאינו
 * מספר שמיש ואינו הערה, כלומר `priceAfterPromo: 0` (הצורה שהמחלץ
 * מייצר כשלא קרא מספר) הודפס כהצהרה שהמחיר **נשאר** — בעוד
 * `hasKnownAfterPrice` קוראת את אותו ערך כ"לא יודעים" ומורידה את
 * החבילה לסוף המיון "מחיר אחרי ההטבה". שתי קריאות הפוכות לאותו שדה,
 * בטבלה ובתפריט המיון שמעליה.
 */
function afterCells(html) {
  const tbody = html.slice(html.indexOf("<tbody>"));
  const rows = [...tbody.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
  return [...(rows[1] ?? "").matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
}

test("השוואה: מחיר-אחרי-הטבה פגום אינו מודפס כ'לא דווח שינוי'", () => {
  const broken = fakePackage("zero-after", 39.9, { priceAfterPromo: 0 });
  const silent = fakePackage("silent", 49.9);
  assert.equal(hasKnownAfterPrice(broken), false, "הרשומה הפגומה נחשבת ידועה");
  assert.equal(hasKnownAfterPrice(silent), true, "הרשומה ששתקה נחשבת לא ידועה");
  assert.deepEqual(afterCells(sheetMarkup([broken, silent])), ["—", "לא דווח שינוי"]);
});

test("השוואה: הערה מילולית גוברת על שדה מספרי פגום", () => {
  const broken = fakePackage("zero-note", 29.9, {
    priceAfterPromo: 0,
    priceAfterPromoNote: "מחיר לאחר פקיעה 44.9 ש״ח",
  });
  const silent = fakePackage("silent", 49.9);
  /*
   * ⚠️ סבב 57: "בתום ההטבה:" לפני הנוסח גם בענף העלייה.
   * התא החזיר שם את הנוסח עירום ונשען על כותרת השורה,
   * והרשומה החיה שיושבת שם (id 23) פותחת במחיר של היום.
   */
  assert.deepEqual(afterCells(sheetMarkup([broken, silent])), [
    "בתום ההטבה: מחיר לאחר פקיעה 44.9 ש״ח",
    "לא דווח שינוי",
  ]);
});

test("השוואה: התא קורא את שדה המחיר-אחרי-הטבה כמו שהמיון קורא אותו", () => {
  const variants = [
    fakePackage("num", 29.9, { priceAfterPromo: 59 }),
    fakePackage("zero", 29.9, { priceAfterPromo: 0 }),
    fakePackage("neg", 29.9, { priceAfterPromo: -5 }),
    fakePackage("silent", 29.9),
    fakePackage("note", 29.9, { priceAfterPromoNote: "אחרי שנתיים 69.9" }),
  ];
  const partner = fakePackage("partner", 49.9);
  for (const p of variants) {
    const cell = afterCells(sheetMarkup([p, partner]))[0];
    const claimsNoChange = cell === "לא דווח שינוי";
    const quiet = p.priceAfterPromo == null && p.priceAfterPromoNote == null;
    // "המחיר נשאר" נאמר אם ורק אם הרשומה שתקה — וזו בדיוק ההגדרה
    // ש-`hasKnownAfterPrice` משתמשת בה כדי לדרג אותה לפי המחיר של היום.
    assert.equal(claimsNoChange, quiet && hasKnownAfterPrice(p), `${p.id}: ${cell}`);
    if (!quiet && !p.priceAfterPromoNote && !hasKnownAfterPrice(p)) {
      assert.equal(cell, "—", `${p.id}: רשומה פגומה לא דורדרה למקף`);
    }
  }
});

test("השוואה: כותרות העמודה והשורה מוצהרות עם scope", () => {
  const html = sheetMarkup(byCategory(ALL, "cellular").slice(0, 3));
  assert.ok(html.includes('scope="col"'));
  assert.ok(html.includes('scope="row"'));
});

/* ────────────────────────────────────────────────────────────────────
 * 2. ציר המחיר קורא את שדה המחיר כמו כל שאר הדף
 * ──────────────────────────────────────────────────────────────────── */

/*
 * ⚠️ `price: 0` היא הצורה שהמחלץ מייצר כשלא קרא מחיר (ids 18/22 בקטלוג
 * של היום, שנעצרות ב-`isListable`). `byPrice` ו-`afterPrice` שולחות
 * אותה לסוף הרשימה; המחוון קרא `?? Infinity` בלבד, ולכן היה מוריד את
 * הקצה התחתון ל-₪0 ומכניס אותה לכל תוצאה.
 */
test("מחוון: רשומה בלי מחיר שמיש אינה קובעת את קצה המחוון", () => {
  const pkgs = [fakePackage("a", 0), fakePackage("b", 50), fakePackage("c", 21.9)];
  /*
   * ⚠️ סבב 42 הוסיף `lowest`/`highest` — הקצוות הלא-מעוגלים.
   * ה-`min`/`max` של המחוון לא זזו (22/50 כמקודם); התוויות שמתחת
   * למחוון עברו לקרוא את השדות החדשים, כדי שלא יציגו ₪22
   * כקצה הקטלוג בזמן שהחבילה הזולה עומדת על ₪21.9.
   */
  assert.deepEqual(priceBoundsOf(pkgs), {
    min: 22,
    max: 50,
    lowest: 21.9,
    highest: 50,
  });
});

test("מחוון: רשומה בלי מחיר שמיש אינה נכנסת לתוצאות של אף ערך מחוון", () => {
  const broken = fakePackage("a", 0);
  const pkgs = [broken, fakePackage("b", 50)];
  const bounds = priceBoundsOf(pkgs);
  for (let v = bounds.min; v <= bounds.max; v++) {
    const ids = catalogResults(pkgs, { ...NONE, maxPrice: v }, "price-asc").map((p) => p.id);
    assert.ok(!ids.includes("a"), `maxPrice=${v} הכניס רשומה בלי מחיר`);
  }
});

test("מחוון: כל ערך בטווח מחזיר לפחות תוצאה אחת בכל קטגוריה", () => {
  for (const cat of ["cellular", "home"]) {
    const pkgs = byCategory(ALL, cat);
    const bounds = priceBoundsOf(pkgs);
    assert.ok(bounds, cat);
    for (let v = bounds.min; v <= bounds.max; v++) {
      const n = catalogResults(pkgs, { ...NONE, maxPrice: v }, "recommended").length;
      assert.ok(n > 0, `${cat}: מחוון על ${v} החזיר 0 תוצאות`);
    }
  }
});

test("מחוון: בלשונית החשמל אין ציר מחיר כלל", () => {
  assert.equal(priceBoundsOf(byCategory(ALL, "electricity")), null);
});

/* ────────────────────────────────────────────────────────────────────
 * 3. מיון
 * ──────────────────────────────────────────────────────────────────── */

/*
 * ⚠️ `byPrice` שולחת רשומה שאין בה מחיר שמיש לסוף **בכוונה**. המיון
 * היורד היה היפוך עיוור של הקומפרטור (`byPrice(b, a)`), ולכן הפך
 * דווקא את השער הזה: "מחיר: מהיקר לזול" היה נפתח בחבילות שהמחיר
 * שלהן לא נקרא. `byAfterPrice` כבר עושה את זה נכון בשני הכיוונים.
 */
test("מיון: 'מהיקר לזול' משאיר רשומה בלי מחיר בסוף, לא בראש", () => {
  const pkgs = [fakePackage("broken", 0), fakePackage("mid", 50), fakePackage("top", 99)];
  const desc = sortCatalog(pkgs, "price-desc").map((p) => p.id);
  assert.deepEqual(desc, ["top", "mid", "broken"]);
  const asc = sortCatalog(pkgs, "price-asc").map((p) => p.id);
  assert.deepEqual(asc, ["mid", "top", "broken"]);
});

test("מיון: שני הכיוונים מונוטוניים על הקטלוג האמיתי", () => {
  for (const cat of ["cellular", "home"]) {
    const pkgs = byCategory(ALL, cat);
    const asc = sortCatalog(pkgs, "price-asc").map((p) => p.price);
    const desc = sortCatalog(pkgs, "price-desc").map((p) => p.price);
    for (let i = 1; i < asc.length; i++) assert.ok(asc[i] >= asc[i - 1], `${cat} asc ב-${i}`);
    for (let i = 1; i < desc.length; i++) assert.ok(desc[i] <= desc[i - 1], `${cat} desc ב-${i}`);
    assert.deepEqual([...desc].reverse(), asc, `${cat}: היורד אינו ההיפוך של העולה`);
  }
});

test("מיון: 'אחרי ההטבה' לא מדרג חבילה שלא ידוע מה תעלה מעל אחת שידוע", () => {
  for (const cat of ["cellular", "home"]) {
    const sorted = sortCatalog(byCategory(ALL, cat), "after-asc");
    let seenUnknown = false;
    for (const p of sorted) {
      /*
       * ⚠️ גם ענף ה-`period` (סבב 40): 20 רשומות מצהירות על תקופת מבצע
       * בטקסט חופשי בלבד, ושני שדות המחיר שלהן ריקים — כלומר הבדיקה
       * הקודמת אמרה עליהן "ידוע" בזמן שהכרטיס שלהן מדפיס "בדקו מה
       * המחיר אחריה". הציר הוא `promoRise`, זה שהכרטיס קורא.
       */
      const known =
        !(p.priceAfterPromoNote && p.priceAfterPromo == null) &&
        promoRise(p)?.kind !== "period";
      if (!known) seenUnknown = true;
      else assert.ok(!seenUnknown, `${cat}: ${p.id} ידוע אך מופיע אחרי לא-ידוע`);
    }
  }
});

test("מיון: המיון אינו משנה את קבוצת התוצאות", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const base = new Set(pkgs.map((p) => p.id));
    for (const sort of ["recommended", "price-asc", "price-desc", "after-asc"]) {
      const ids = catalogResults(pkgs, NONE, sort).map((p) => p.id);
      assert.equal(ids.length, pkgs.length, `${cat}/${sort}`);
      assert.deepEqual(new Set(ids), base, `${cat}/${sort}`);
    }
  }
});

/* ────────────────────────────────────────────────────────────────────
 * 4. המונים שעל השבבים מסכימים עם הרשימה שמתחתיהם
 * ──────────────────────────────────────────────────────────────────── */

test("מסננים: המונה על כל אפשרות הוא בדיוק מה שהיא מוסיפה לתוצאות", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const bounds = priceBoundsOf(pkgs);
    const prices = bounds ? [null, bounds.min, Math.round((bounds.min + bounds.max) / 2)] : [null];
    /*
     * ⚠️ השבבים שהמסך באמת מציע (`typeFacets`) ולא ערכי `p.type`
     * הגולמיים. מסבב 62 ציר הסוג בחשמל נקרא מ-`spec.customerType`,
     * ולכן `"חשמל"` הוא ערך שאין לו שבב — וסימון שלו אינו מצב שהגולש
     * יכול להגיע אליו. האינווריאנט לא נחלש: הוא נבדק עכשיו בדיוק על
     * מה שאפשר ללחוץ עליו.
     */
    const types = typeFacets(pkgs, NONE).map(([t]) => t);

    for (const maxPrice of prices) {
      for (const seedTypes of [[], types.slice(0, 1)]) {
        const base = { providers: [], types: seedTypes, maxPrice };
        const before = catalogResults(pkgs, base, "recommended").length;
        for (const o of providerFacets(pkgs, base)) {
          const after = shownResults(pkgs, { ...base, providers: [o.slug] }, "recommended").length;
          assert.equal(after, o.count, `${cat}: חברה ${o.slug} הצהירה ${o.count} והחזירה ${after}`);
        }
        /*
         * שתי חברות הן איחוד: הסכום של שני המונים.
         *
         * ⚠️ **רק כשההצמדה אינה נוגסת.** זו בדיוק הזהות שסבב 65
         * מתעד שאין לקבע ("ולא 'המונה שווה למה שהלחיצה מוסיפה' —
         * האינווריאנט הזה אינו נכון בתכנון הזה"): ציר החברה הוא OR,
         * וההצמדה `Math.max(maxPrice, bounds.min)` מודדת את מצב
         * האיחוד — שה-`min` שלו יכול להיות **נמוך** משל כל אחד
         * מהשניים — ולכן התקרה יורדת והאיחוד מציג פחות מהסכום.
         * מסבב 67 כל מונה נספר בתקרה של המצב שלו (`valueMaxPrice`),
         * ולכן שלוש תקרות שונות נפגשות כאן. במצב שבו התקרה הגולמית
         * יושבת בתוך הטווח של מצב האיחוד — כלומר ההצמדה אינה
         * משנה דבר — הזהות נשארת במלואה, וזה מה שנבדק.
         */
        const two = providerFacets(pkgs, base).slice(0, 2);
        if (two.length === 2) {
          const union = { ...base, providers: two.map((o) => o.slug) };
          /* ההצמדה אינה נוגסת באף אחד משלושת המצבים שנפגשים כאן. */
          const clampBites = [union, ...two.map((o) => ({ ...base, providers: [o.slug] }))].some(
            (state) => {
              if (base.maxPrice == null) return false;
              const b = priceBoundsOf(pkgs.filter((p) => matchesFilters(p, state, "maxPrice")));
              return b != null && base.maxPrice < b.min;
            },
          );
          if (!clampBites) {
            const after = shownResults(pkgs, union, "recommended").length;
            assert.equal(after, two[0].count + two[1].count, `${cat}: איחוד שתי חברות`);
          }
        }
        assert.ok(before >= 0);
      }
    }
  }
});

test("מסננים: המונה על שבב סוג הוא בדיוק מה שהוא מחזיר", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const bounds = priceBoundsOf(pkgs);
    const providerSlugs = [...new Set(pkgs.map((p) => p.provider.slug))];
    const seeds = [[], providerSlugs.slice(0, 1)];
    const prices = bounds ? [null, Math.round((bounds.min + bounds.max) / 2)] : [null];

    for (const maxPrice of prices) {
      for (const providers of seeds) {
        const base = { providers, types: [], maxPrice };
        for (const [type, count] of typeFacets(pkgs, base)) {
          const after = catalogResults(pkgs, { ...base, types: [type] }, "recommended").length;
          assert.equal(after, count, `${cat}: סוג ${type} הצהיר ${count} והחזיר ${after}`);
        }
      }
    }
  }
});

/*
 * ⚠️ מסנן פעיל חייב להיות ניתן לביטול. פעמיים כבר קרה שאפשרות
 * **מסומנת** נעלמה מהמסך כשמסנן אחר צמצם את התוצאות — תג סינון
 * שמראה 2, תוצאות מסוננות, ושום פקד לבטל.
 */
test("מסננים: אפשרות מסומנת נשארת ברשימה גם כשהמונה שלה 0", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const bounds = priceBoundsOf(pkgs);
    const providerSlugs = [...new Set(pkgs.map((p) => p.provider.slug))];
    /*
     * ⚠️ השבבים שהמסך באמת מציע (`typeFacets`) ולא ערכי `p.type`
     * הגולמיים. מסבב 62 ציר הסוג בחשמל נקרא מ-`spec.customerType`,
     * ולכן `"חשמל"` הוא ערך שאין לו שבב — וסימון שלו אינו מצב שהגולש
     * יכול להגיע אליו. האינווריאנט לא נחלש: הוא נבדק עכשיו בדיוק על
     * מה שאפשר ללחוץ עליו.
     */
    const types = typeFacets(pkgs, NONE).map(([t]) => t);
    const prices = bounds ? [null, bounds.min, bounds.max] : [null];

    for (const maxPrice of prices) {
      for (const slug of providerSlugs) {
        for (const type of types) {
          const f = { providers: [slug], types: [type], maxPrice };
          assert.ok(
            providerFacets(pkgs, f).some((o) => o.slug === slug),
            `${cat}: החברה ${slug} נעלמה בזמן שהיא מסומנת`,
          );
          assert.ok(
            typeFacets(pkgs, f).some(([t]) => t === type),
            `${cat}: הסוג ${type} נעלם בזמן שהוא מסומן`,
          );
        }
      }
    }
  }
});

test("מסננים: בלי מסננים סכום מוני החברות הוא מספר התוצאות", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const sum = providerFacets(pkgs, NONE).reduce((a, o) => a + o.count, 0);
    assert.equal(sum, pkgs.length, cat);
  }
});

/*
 * ⚠️ הפער נסגר: רשומה בלי סוג קריא נכנסת לדלי "אחר" (`typeKey`), ולכן
 * סכום השבבים הוא בדיוק מספר התוצאות בכל קטגוריה. לפני זה id 147
 * בחשמל נעלם גם כששלושת השבבים דלוקים — מסנן שאין לו בו פקד.
 */
test("מסננים: סכום שבבי הסוג הוא בדיוק מספר התוצאות", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const sum = typeFacets(pkgs, NONE).reduce((a, [, n]) => a + n, 0);
    assert.equal(sum, pkgs.length, cat);
  }
});

test("מסננים: סימון כל שבבי הסוג אינו מסתיר אף תוצאה", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const types = typeFacets(pkgs, NONE).map(([t]) => t);
    const shown = pkgs.filter((p) => matchesFilters(p, { ...NONE, types }));
    assert.equal(shown.length, pkgs.length, `${cat}: ${types.join(", ")}`);
  }
  /*
   * ⚠️ מסבב 62 id 147 אינו עוד ב-"אחר" אלא ב-"לקוח פרטי", יחד עם
   * התאום שלו id 150: ציר הסוג בחשמל נקרא מ-`spec.customerType`
   * ולא מ-`p.type` הגולמי (שם 147 הוא `null`). הדרישה נשמרת במלואה
   * — לרשומה הזו יש פקד שמחזיר אותה — רק ששם הפקד השתנה, והוא
   * עכשיו אותו שם שהאריח "מיועד ל" על הכרטיס שלה כבר מדפיס.
   */
  const elec = byCategory(ALL, "electricity");
  assert.deepEqual(
    typeFacets(elec, NONE)
      .map(([t]) => t)
      .sort(),
    ["ועד בית", "לקוח עסקי", "לקוח פרטי"],
    "שלושת סוגי הלקוח, ובלי שבב שנקרא בשם הלשונית עצמה",
  );
  assert.ok(
    elec
      .filter((p) => matchesFilters(p, { ...NONE, types: ["לקוח פרטי"] }))
      .some((p) => String(p.id) === "147"),
    "מסלול בלי סוג קריא (id 147) חייב פקד שמחזיר אותו",
  );
});

/* ────────────────────────────────────────────────────────────────────
 * 5. השם הנגיש של פקד שנושא מונה
 * ──────────────────────────────────────────────────────────────────── */

/*
 * ⚠️ חישוב השם הנגיש משרשר את טקסט הילדים בלי להוסיף רווח כשאין
 * רווח ב-DOM. תיבת הסימון של החברה הכריזה "גולן טלקום18" והלשונית
 * "סלולר55"; שבבי הסוג דווקא כן הפרידו — אותו נתון בשלוש צורות
 * בשלושה פקדים שיושבים זה מעל זה.
 */
function accessibleNames(html, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>`, "g");
  return [...html.matchAll(re)]
    .map((m) => /aria-label="([^"]*)"/.exec(m[0]))
    .filter(Boolean)
    .map((m) => m[1]);
}

test("נגישות: המונה על תיבת החברה ועל שבב הסוג אינו נדבק לשם", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const html = renderToStaticMarkup(
      React.createElement(CatalogBrowser, { packages: pkgs, category: cat }),
    );
    const unit = cat === "electricity" ? "מסלול" : "חביל";

    for (const o of providerFacets(pkgs, NONE)) {
      const expected = `${o.name}, ${o.count} `;
      assert.ok(
        html.includes(`aria-label="${escapeAttr(expected)}`),
        `${cat}: לתיבת ${o.name} אין שם נגיש שמפריד את המונה`,
      );
    }
    for (const [type, count] of typeFacets(pkgs, NONE)) {
      assert.ok(
        html.includes(`aria-label="${escapeAttr(`${type}, ${count} `)}`),
        `${cat}: לשבב ${type} אין שם נגיש שמפריד את המונה`,
      );
    }
    // המילה שמסבירה מה נספר — חבילות או מסלולים — לפי הקטגוריה.
    assert.ok(
      accessibleNames(html, "input").some((n) => n.includes(unit)),
      `${cat}: המונה אינו אומר מה הוא מונה`,
    );
  }
});

test("נגישות: הלשונית מכריזה את הקטגוריה והמונה בנפרד", () => {
  const html = renderToStaticMarkup(React.createElement(CatalogTabs, { packages: ALL }));
  // שלוש הלשוניות ראשונות ב-DOM; מה שאחריהן הוא שבבי הסוג של הקטלוג.
  const names = accessibleNames(html, "button")
    .filter((n) => /, \d/.test(n))
    .slice(0, 3);
  assert.deepEqual(names, [
    `סלולר, ${byCategory(ALL, "cellular").length} חבילות`,
    `אינטרנט וטלוויזיה, ${byCategory(ALL, "home").length} חבילות`,
    `חשמל, ${byCategory(ALL, "electricity").length} מסלולים`,
  ]);
});

test("נגישות: צורת היחיד נשמרת גם בשם הנגיש", () => {
  const html = renderToStaticMarkup(
    React.createElement(CatalogTabs, { packages: [byCategory(ALL, "cellular")[0]] }),
  );
  assert.ok(
    accessibleNames(html, "button").includes("סלולר, 1 חבילה"),
    "לשונית עם חבילה אחת הכריזה 'חבילות'",
  );
});

test("מסננים: הפרדיקט מנטרל ציר אחד בלבד", () => {
  const p = fakePackage("a", 50, { type: "4G" });
  const f = { providers: ["other"], types: ["5G"], maxPrice: 10 };
  assert.equal(matchesFilters(p, f), false);
  assert.equal(matchesFilters(p, f, "providers"), false);
  assert.equal(matchesFilters(p, { ...f, types: [], maxPrice: null }, "providers"), true);
  assert.equal(matchesFilters(p, { providers: [], types: [], maxPrice: 50 }), true);
  assert.equal(matchesFilters(p, { providers: [], types: [], maxPrice: 49 }), false);
  // רשומה בלי סוג אינה נתפסת על ידי שום שבב סוג.
  assert.equal(
    matchesFilters(fakePackage("b", 50, { type: null }), { providers: [], types: ["5G"], maxPrice: null }),
    false,
  );
});

/* ────────────────────────────────────────────────────────────────────
 * 7. הקומפרטור הוא סדר מלא, והמסננים אינם מסך ללא מוצא
 * ──────────────────────────────────────────────────────────────────── */

const SORT_KEYS = ["recommended", "price-asc", "price-desc", "after-asc"];

/*
 * ⚠️ מונוטוניות לבדה אינה מספיקה. שלושת הקומפרטורים כאן אינם
 * `a - b` פשוט: `byPriceDesc` מפריד קודם לפי `priceRankable` ואז
 * הופך את `byPrice`, ו-`byAfterPrice` מפריד לפי `hasKnownAfterPrice`
 * ומדרג כל קבוצה בשדה **אחר** (`afterPrice` מול `byPrice`). חלוקה
 * לקבוצות שאינה עקבית עם הדירוג בתוכן היא בדיוק הצורה שבה קומפרטור
 * מפסיק להיות טרנזיטיבי — ואז `Array.sort` מחזיר סדר שתלוי בסדר
 * הקלט, כלומר שתי קטגוריות עם אותן חבילות מסודרות אחרת. הבדיקה
 * מאמתת את שלוש התכונות על הקטלוג האמיתי ובכל ארבעת המיונים.
 */
test("מיון: כל מיון הוא סדר מלא — אנטי-סימטרי וטרנזיטיבי", () => {
  /** הסימן שהקומפרטור מחזיר, דרך `sortCatalog` בלבד (הוא אינו מיוצא). */
  const sign = (sort) => (a, b) => {
    const forward = sortCatalog([a, b], sort);
    if (forward[0] !== a) return 1;
    // מיון יציב: אם השניים שקולים, `[b, a]` נשאר `[b, a]`.
    return sortCatalog([b, a], sort)[0] === b ? 0 : -1;
  };

  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    for (const sort of SORT_KEYS) {
      const cmp = sign(sort);
      const n = pkgs.length;
      const m = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => cmp(pkgs[i], pkgs[j])),
      );
      for (let i = 0; i < n; i++) {
        assert.equal(m[i][i], 0, `${cat}/${sort}: ${pkgs[i].id} אינו שקול לעצמו`);
        for (let j = 0; j < n; j++) {
          // ⚠️ `ok` ולא `equal`: `-0` ו-`0` אינם שווים ב-`assert.strict`.
          assert.ok(
            m[i][j] === -m[j][i],
            `${cat}/${sort}: ${pkgs[i].id} מול ${pkgs[j].id} אינו אנטי-סימטרי`,
          );
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (m[i][j] > 0) continue;
          for (let k = 0; k < n; k++) {
            if (m[j][k] > 0) continue;
            assert.ok(
              m[i][k] <= 0,
              `${cat}/${sort}: ${pkgs[i].id} ≤ ${pkgs[j].id} ≤ ${pkgs[k].id} אך ${pkgs[i].id} > ${pkgs[k].id}`,
            );
          }
        }
      }
    }
  }
});

/*
 * ⚠️ מסנן פעיל חייב להיות ניתן לביטול — והבדיקה שמעל מאמתת את זה
 * על צירוף **בודד** של שני מסננים. כאן זה נבדק על מסלול שלם של
 * לחיצות: בכל צעד נלחץ רק פקד שבאמת מופיע על המסך (רשימת החברות,
 * שבבי הסוג כשה-fieldset שלהם מרונדר, והמחוון רק כשהוא קיים), ואז
 * נדרשות שתי תכונות — שכל אילוץ פעיל נמצא על פקד גלוי, ושמסך של
 * אפס תוצאות אפשר לצאת ממנו בביטול **אחד**, בלי "נקה הכל" שמוחק
 * גם את שאר המסננים. זו הצורה המדויקת של "0 חבילות, תג שמראה 2,
 * ושום פקד לבטל" שכבר קרה כאן פעמיים.
 */
test("מסננים: אין מסלול לחיצות שנתקע", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const pkgs = byCategory(ALL, cat);
    const bounds = priceBoundsOf(pkgs);
    const total = catalogResults(pkgs, NONE, "recommended").length;

    /*
     * מה שהעמודה הצדדית מרנדרת בפועל עבור מצב המסננים הנתון.
     *
     * ⚠️ מודל המחוון היה `bounds != null && cat !== "electricity"` על
     * ה-`bounds` ה**לא מסוננים** — והוא התיישן מול ה-JSX בשני דברים:
     * הקצוות נמדדים על הרשימה המסוננת (תיקון סבב 63) ויש שער
     * `max > min`. כלומר האינווריאנטה שבשורות שמתחת ("מחוון פעיל
     * ואינו על המסך") לא נאכפה בכלל, והמסלול שבו שבב מוריד את הפקד
     * ומשאיר תקרה חותכת עבר בירוק. ראה `effectiveMaxPrice`.
     */
    const boundsFor = (f) => priceBoundsOf(pkgs.filter((p) => matchesFilters(p, f, "maxPrice")));
    /* אותה גזירה שב-`CatalogBrowser`: הצמדה לטווח ואז "תקרה שאינה חותכת = אין תקרה". */
    const effective = (f) => {
      if (f.maxPrice == null) return null;
      const b = boundsFor(f);
      if (b == null) return null;
      const clamped = Math.max(f.maxPrice, b.min);
      return clamped >= b.max ? null : clamped;
    };
    const visible = (f) => {
      const types = typeFacets(pkgs, f);
      const b = boundsFor(f);
      return {
        providers: providerFacets(pkgs, f).map((o) => o.slug),
        // ⚠️ אותו שער כמו ב-JSX: `length > 1 || יש סוג מסומן`.
        types: types.length > 1 || f.types.length > 0 ? types.map(([t]) => t) : [],
        slider: b != null && b.max > b.min && cat !== "electricity",
      };
    };

    /* מסלול דטרמיניסטי — אותן לחיצות בכל הרצה. */
    let seed = 12345;
    const pick = (n) => ((seed = (seed * 48271) % 2147483647) % n);

    for (let walk = 0; walk < 200; walk++) {
      let f = NONE;
      for (let step = 0; step < 6; step++) {
        const vis = visible(f);
        const axis = pick(3);
        if (axis === 0 && vis.providers.length > 0) {
          const v = vis.providers[pick(vis.providers.length)];
          f = {
            ...f,
            providers: f.providers.includes(v)
              ? f.providers.filter((x) => x !== v)
              : [...f.providers, v],
          };
        } else if (axis === 1 && vis.types.length > 0) {
          const v = vis.types[pick(vis.types.length)];
          f = { ...f, types: f.types.includes(v) ? f.types.filter((x) => x !== v) : [...f.types, v] };
        } else if (axis === 2 && vis.slider) {
          const v = bounds.min + pick(bounds.max - bounds.min + 1);
          f = { ...f, maxPrice: v >= bounds.max ? null : v };
        }

        const where = `${cat} ${JSON.stringify(f)}`;
        const after = visible(f);
        for (const slug of f.providers) {
          assert.ok(after.providers.includes(slug), `${where}: החברה ${slug} פעילה ואינה על המסך`);
        }
        for (const type of f.types) {
          assert.ok(after.types.includes(type), `${where}: הסוג ${type} פעיל ואינו על המסך`);
        }
        /*
         * ⚠️ התקרה ה**מיושבת** היא זו שמסננת, ולכן היא זו שנבדקת —
         * גם באינווריאנטה, גם בתוצאות וגם בתג. ראה `effectiveMaxPrice`.
         */
        const cap = effective(f);
        const applied = { ...f, maxPrice: cap };
        if (cap != null) assert.ok(after.slider, `${where}: מחוון פעיל ואינו על המסך`);

        const results = catalogResults(pkgs, applied, "recommended").length;
        const badge = f.providers.length + f.types.length + (cap != null ? 1 : 0);
        if (badge === 0) assert.equal(results, total, `${where}: אין מסננים והתוצאות צומצמו`);
        if (results !== 0) continue;

        const undos = [
          ...f.providers.map((x) => ({ ...f, providers: f.providers.filter((y) => y !== x) })),
          ...f.types.map((x) => ({ ...f, types: f.types.filter((y) => y !== x) })),
          ...(cap != null ? [{ ...f, maxPrice: null }] : []),
        ];
        assert.ok(
          undos.some(
            (g) => catalogResults(pkgs, { ...g, maxPrice: effective(g) }, "recommended").length > 0,
          ),
          `${where}: אפס תוצאות ואין ביטול בודד שמחזיר תוצאה`,
        );
      }
    }
  }
});

/* ────────────────────────────────────────────────────────────────────
 * 8. שערים שנוספו בסבב 13.10.2026
 * ──────────────────────────────────────────────────────────────────── */

/*
 * ⚠️ שדה פגום בכרטיס אינו מפיל את הדף.
 *
 * `badges` הוא השדה היחיד שהכרטיס קורא כמערך, ו-`pkg.badges.map`
 * נקרא בלי שער בכלל — לא `Array.isArray` ולא `?.`. הקטלוג נכנס דרך
 * `as unknown as Catalog`, כלומר אין ולידציה בזמן ריצה: `badges: null`
 * זורק `reading 'map'` ו-`badges: "5G"` זורק `map is not a function`,
 * שניהם **בתוך רינדור שרת** — כלומר כל דף `/lp` מחזיר 500 במקום
 * שכרטיס אחד יציג תג אחד פחות. אותה מחלקה בדיוק של `spec: null`
 * ושל `lineTiers` כמחרוזת.
 */
test("כרטיס: שדה התגים הפגום אינו מפיל את רינדור הדף", () => {
  const base = byCategory(ALL, "cellular")[0];
  for (const badges of [null, undefined, "5G", 7, {}, [null, "", "5G", 3]]) {
    const html = renderToStaticMarkup(
      React.createElement(PackageCard, { pkg: { ...base, badges }, onCompareToggle() {} }),
    );
    assert.ok(html.includes(escapeAttr(base.name)), `badges=${JSON.stringify(badges)}`);
    assert.ok(!/NaN|\[object|>null<|>undefined</.test(html), `badges=${JSON.stringify(badges)}`);
  }
  // תג תקין כן מצויר, כדי שהשער לא יהפוך למחיקה גורפת.
  const ok = renderToStaticMarkup(
    React.createElement(PackageCard, { pkg: { ...base, badges: ["תג בדיקה"] }, onCompareToggle() {} }),
  );
  assert.ok(ok.includes("תג בדיקה"));
});

/*
 * ⚠️ `badges` כמחרוזת לא רק מפיל — הוא גם מעלים בשקט. השורה שמתחת
 * למערך התגים שואלת `badges.includes(pkg.type)`, ועל מחרוזת
 * `includes` הוא בדיקת **תת-מחרוזת**: `badges: "5G פלוס"` היה מסתיר
 * את שבב הסוג `5G` אף שאין שום תג כזה.
 */
test("כרטיס: שבב הסוג אינו נעלם מתוך תגים שאינם מערך", () => {
  const base = { ...byCategory(ALL, "cellular")[0], type: "5G" };
  const html = renderToStaticMarkup(
    React.createElement(PackageCard, { pkg: { ...base, badges: "5G פלוס" } }),
  );
  assert.ok(html.includes(">5G<"), "שבב הסוג נעלם");
});

/*
 * ⚠️ ה-`id` של תיבת ההשוואה הוא **חוזה בין שני קבצים**: הכרטיס מצייר
 * אותו, ו-`CompareTray` מחפש אותו ב-`getElementById` כדי להחזיר את
 * הפוקוס אחרי שהמגש נפרק (הסרת השבב האחרון, או "נקה"). התבנית הייתה
 * כתובה פעמיים, ו-`getElementById` מחזיר `null` **בשקט** — כלומר
 * פיצול בין השניים אינו שגיאה אלא פוקוס שנופל ל-`<body>`, אחרי כל
 * הקטלוג. הבדיקה מצליבה את שתי הקצוות.
 */
test("נגישות: הכרטיס והמגש מסכימים על מזהה תיבת ההשוואה", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    for (const pkg of byCategory(ALL, cat)) {
      const html = renderToStaticMarkup(
        React.createElement(PackageCard, { pkg, onCompareToggle() {} }),
      );
      assert.ok(
        html.includes(`id="${escapeAttr(compareCheckboxId(pkg))}"`),
        `${cat}/${pkg.id}: הכרטיס אינו מצייר את ה-id שהמגש מחפש`,
      );
    }
  }
});

/*
 * ⚠️ "נקה הכל" מבטל את התנאי לקיומו שלו. הוא היה מרונדר רק כש-
 * `hasFilters`, ולכן הלחיצה שהפעילה אותו הוציאה אותו מה-DOM: משתמש
 * מקלדת נשאר בלי אלמנט ממוקד, הפוקוס נפל ל-`<body>` וה-Tab הבא
 * התחיל מראש הדף. אותה מחלקה בדיוק שתוקנה כאן לכפתור השליחה,
 * ל-✕ של שבב ההשוואה ולכפתור "השוו". הפקד נשאר במקומו ומצהיר
 * `aria-disabled` כשאין מה לנקות.
 */
test("נגישות: 'נקה הכל' נשאר בסדר המקלדת גם כשאין מסננים", () => {
  for (const cat of ["cellular", "home", "electricity"]) {
    const html = renderToStaticMarkup(
      React.createElement(CatalogBrowser, { packages: byCategory(ALL, cat), category: cat }),
    );
    const buttons = [...html.matchAll(/<button[^>]*>[^<]*נקה הכל/g)].map((m) => m[0]);
    assert.equal(buttons.length, 1, `${cat}: 'נקה הכל' אינו בדף`);
    assert.ok(!/\sdisabled(?:=|\s|>)/.test(buttons[0]), `${cat}: 'נקה הכל' יצא מסדר ה-Tab`);
    assert.ok(
      buttons[0].includes('aria-disabled="true"'),
      `${cat}: 'נקה הכל' אינו מצהיר שהוא לא זמין בלי מסננים`,
    );
  }
});

/*
 * ⚠️ תווית המיון בחשמל חייבת לומר את הציר ש-`electricityRank` מקבצת
 * לפיו, וזה `spec.allHours`/`hoursText` — **שעות היממה**. היא אמרה
 * "הנחה: על כל החשבון תחילה", שהוא `discountScope` — מה שההנחה חלה
 * עליו בתוך החשבון — ציר שהדירוג אינו מכיר כלל (ממצא פתוח, אין
 * בקטלוג מקדם לחלקו של הרכיב). התוצאה: שני המסלולים הראשונים תחת
 * הכותרת הזו הם דווקא כאלה שהכרטיס והטבלה מדפיסים עליהם "הנחה על
 * רכיב … בחשבון בלבד", בזמן שמסלולים ללא שום הסתייגות יושבים מתחתם.
 */
test("מיון: תווית החשמל אינה מבטיחה הנחה על כל החשבון", () => {
  const el = byCategory(ALL, "electricity");
  const top = sortCatalog(el, "price-asc")[0];
  // ההוכחה שהתווית הקודמת הייתה שקר: ראש הרשימה מסתייג על הרכיב.
  assert.ok(
    discountScope(top) != null,
    `ראש 'price-asc' (${top.id}) אינו מסתייג — ההוכחה התיישנה, בדקו מחדש`,
  );
  const html = renderToStaticMarkup(
    React.createElement(CatalogBrowser, { packages: el, category: "electricity" }),
  );
  const options = [...html.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((m) => m[1]);
  assert.ok(
    options.every((o) => !o.includes("כל החשבון")),
    `תפריט המיון מבטיח הנחה על כל החשבון: ${JSON.stringify(options)}`,
  );
  /*
   * ⚠️ סבב 44 שינה את התווית הזו מ-"הנחה: בכל השעות תחילה". אותה
   * בדיקה בדיוק, פעם שנייה ועל ציר שני: "בכל השעות" הבטיחה
   * `allHours`, בזמן שהדירוג מקבץ לפי **היעדר הצהרה** על שעות —
   * והשורה שמתחת כאן היא בעצמה ההגדרה המדויקת של מה שהדירוג עושה
   * ("מי שאינו מצהיר על שעות חלקיות"). חמש רשומות נושאות
   * `allHours: false` וגם `hoursText: null`, ושלוש מהן יושבות מעל
   * כל ארבע הרשומות שהכרטיס שלהן כן מדפיס "כל השעות".
   */
  assert.ok(options.includes("הנחה: ללא חלון שעות תחילה"), JSON.stringify(options));
  assert.ok(
    options.every((o) => !o.includes("בכל השעות")),
    `תפריט המיון מבטיח הנחה בכל השעות: ${JSON.stringify(options)}`,
  );
  // ומה שהדירוג כן עושה: הקבוצה הראשונה היא מי שאינו מצהיר על שעות חלקיות.
  const partial = (p) => !p.spec.allHours && p.spec.hoursText != null;
  let seenPartial = false;
  for (const p of sortCatalog(el, "price-asc")) {
    if (partial(p)) seenPartial = true;
    else assert.ok(!seenPartial, `${p.id} אינו חלקי-שעות אך מופיע אחרי מסלול חלקי`);
  }
});

/*
 * ⚠️ `provider` פגום הפיל את רינדור השרת של `/lp` כולו, בשני קוראים
 * שונים באותו רינדור: רצועת הלוגואים בהירו (`providers` ב-`catalog.ts`)
 * ומסנן החברה כאן (`matchesFilters`/`providerFacets`, שקראו
 * `p.provider.slug` בלי שער). זו אותה מחלקה בדיוק של `spec: null`,
 * `lineTiers` כמחרוזת ו-`badges` שאינו מערך — רשומה אחת פגומה חייבת
 * ליפול בשקט ולא לקחת איתה את הדף.
 *
 * השער היחיד הוא `providerSlug` ב-`catalog.ts`, כי שער מקומי כאן הוא
 * ביטחון מדומה: הרצועה קוראת את אותו שדה ומתרסקת קודם.
 */
test("ספק פגום מפיל חבילה אחת מהמסנן ולא את רינדור הדף", () => {
  const pkgs = byCategory(ALL, "cellular");
  const real = pkgs[0];
  const slug = real.provider.slug;
  const NONE = { providers: [], types: [], maxPrice: null };
  const PICKED = { providers: [slug], types: [], maxPrice: null };

  for (const bad of [null, undefined, "golan", 7, [], { slug: null }, { slug: "" }, { slug: 5 }]) {
    const p = { ...real, provider: bad };
    const shape = JSON.stringify(bad);

    // המסנן כבוי: הרשומה אינה נפסלת על ציר שלא נבחר בו דבר.
    assert.equal(matchesFilters(p, NONE), true, `מסנן כבוי פסל ספק ${shape}`);
    // המסנן פעיל: אין ממה להתאים, ולכן היא נושרת — בלי לזרוק.
    assert.equal(matchesFilters(p, PICKED), false, `מסנן פעיל קיבל ספק ${shape}`);
    // והיא אינה אפשרות בתפריט החברות.
    assert.ok(
      !providerFacets([p], NONE).length,
      `ספק ${shape} הופיע כאפשרות בתפריט`,
    );
  }

  // והדף כולו נבנה עם רשומה פגומה בתוך המערך.
  const html = renderToStaticMarkup(
    React.createElement(CatalogBrowser, {
      packages: [{ ...real, id: "bad-provider", provider: null }, ...pkgs],
      category: "cellular",
    }),
  );
  assert.ok(html.length > 0);
  // המונים ממשיכים לספור את כל השאר.
  const sum = providerFacets(pkgs, NONE).reduce((a, o) => a + o.count, 0);
  assert.equal(sum, pkgs.length, "ספק פגום הוריד חבילות תקינות מהמונים");
});

/*
 * ⚠️ "מסלול משפחתי" הוא מחיר לקו מתוך כמה קווים, ולכן `computeSaving`
 * מחילה את `familyPriceOnly` מאחורי `track !== "cellular"`. ל-`priceNote`
 * השער הזה חסר, ו-`FAMILY_ONLY` כולל `/family/i` — כלומר חבילת בית
 * שהמילה מופיעה בשמה הייתה מקבלת "משני מנויים ומעלה" על חיבור אחד,
 * הסתייגות שהרשומה לא מסרה. רדום בקטלוג של היום, ולכן זה שער לרענון.
 */
test("הסתייגות 'מסלול משפחתי' אינה מודפסת על חבילת בית", () => {
  const home = byCategory(ALL, "home").find((p) => p.price != null);
  assert.ok(home, "אין חבילת בית עם מחיר — ההוכחה התיישנה");
  // אפס התאמות בבית היום: אם זה משתנה, השער הזה הפך לפגם חי.
  assert.ok(
    !byCategory(ALL, "home").some(familyPriceOnly),
    "חבילת בית נושאת כבר 'family' — בדקו את ההסתייגות בפועל",
  );
  const named = { ...home, name: `${home.name} FAMILY`, rawName: `${home.rawName ?? home.name} FAMILY` };
  assert.ok(familyPriceOnly(named), "השער לא נתפס — ההוכחה אינה תקפה");
  const note = priceNote(named);
  assert.ok(
    note == null || !note.value.includes("משפחתי"),
    `חבילת בית קיבלה הסתייגות משפחתית: ${JSON.stringify(note)}`,
  );
  // ובסלולר ההסתייגות דווקא כן נאמרת.
  /*
   * ⚠️ וגם **בלי מדרגות כמות**. ענף `familyPriceOnly` ב-`priceNote`
   * מושתק במכוון כשהרשומה מסרה מדרגות (ההערה שם: "אותה עובדה, שני
   * ניסוחים"), ולכן רשומה עם מדרגות אינה יכולה להוכיח שההסתייגות
   * נאמרת בסלולר. הבחירה הראשונה נפלה בסבב 75 על id 129, שקיבלה
   * שורת מדרגות מהפרוזה — כלומר הפיקסצ'ר התיישן, לא השער.
   */
  const cell = byCategory(ALL, "cellular").find(
    (p) => p.price != null && !requiresMultipleLines(p) && usableLineTiers(p).length === 0,
  );
  assert.ok(cell, "אין חבילת סלולר בלי מדרגות — ההוכחה התיישנה");
  const cellNamed = { ...cell, name: `${cell.name} FAMILY`, rawName: `${cell.rawName ?? cell.name} FAMILY` };
  assert.ok(priceNote(cellNamed)?.value.includes("משפחתי"), "ההסתייגות נעלמה גם בסלולר");
});
