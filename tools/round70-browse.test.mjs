import assert from "node:assert/strict";
import Module from "node:module";
import { test } from "node:test";

/*
 * ⚠️ `src/app/lp/actions.ts` מוחלף — ראה `lpBrowse.test.mjs` לנימוק
 * המלא (מודול `"use server"` עם `await` ברמת המודול, ש-tsx אינו יכול
 * לקמפל ל-CJS; שרשרת הייבוא היא `CatalogBrowser → PackageCard →
 * LeadForm → ../actions`).
 */
const loadModule = Module._load;
Module._load = function (request, parent, isMain) {
  if (/(^|[\/])actions(\.ts)?$/.test(request)) {
    return { __esModule: true, submitLandingLead: async () => ({ ok: true }) };
  }
  return loadModule.call(this, request, parent, isMain);
};

const { basePackages, listable } = await import("../src/app/lp/catalog/catalog.ts");
const { hasAnyFilterControl, priceBoundsOf, matchesFilters } = await import(
  "../src/app/lp/ui/CatalogBrowser.tsx"
);

const ALL = listable(basePackages());
const EMPTY = { providers: [], types: [], maxPrice: null, commitment: null };

/** 18 המשטחים שהדף מגיש בפועל: 3 לשוניות + 15 מקטעי עמוד ספק. */
const SURFACES = (() => {
  const out = [];
  for (const c of ["cellular", "home", "electricity"]) {
    out.push([`tab:${c}`, ALL.filter((p) => p.category === c)]);
  }
  for (const slug of [...new Set(ALL.map((p) => p.provider.slug))]) {
    for (const c of ["cellular", "home", "electricity"]) {
      const list = ALL.filter((p) => p.provider.slug === slug && p.category === c);
      if (list.length) out.push([`provider/${slug}#${c}`, list]);
    }
  }
  return out;
})();

/*
 * ─────────────────────────────────────────────────────────────────────
 * סבב 70, `CatalogBrowser.tsx`. ההערה על `hasAnyFilterControl`
 * מצהירה שאלה "**אותם** שלושה תנאים, ממקום אחד, כדי שלא יתיישנו
 * בנפרד" — ושני הפרטים של ציר המחיר התיישנו בדיוק כך: ה-JSX דורש
 * `max > min` ומודד על הרשימה המסוננת, והשער בדק `!= null` על
 * הרשימה הלא-מסוננת. אפס תזוזה ב-18 המשטחים החיים.
 * ─────────────────────────────────────────────────────────────────────
 */

/*
 * ⚠️ שני משטחי החשמל שמחזירים `false` עשו זאת גם לפני השינוי: אין
 * להם מחיר (`priceBoundsOf` מחזיר `null`), ספק אחד וסוג אחד — כלומר
 * באמת אין בהם במה לסנן. המפה הזו מקובעת כמות שהיא.
 */
test("18 משטחים, ואף אחד מהם לא זז", () => {
  assert.equal(SURFACES.length, 18);
  assert.deepEqual(
    SURFACES.map(([name, list]) => `${name}=${hasAnyFilterControl(list, EMPTY) ? 1 : 0}`),
    [
      "tab:cellular=1",
      "tab:home=1",
      "tab:electricity=1",
      "provider/golan#cellular=1",
      "provider/cellcom#cellular=1",
      "provider/cellcom#home=1",
      "provider/cellcom#electricity=1",
      "provider/pelephone#cellular=1",
      "provider/hot-mobile#cellular=1",
      "provider/partner#cellular=1",
      "provider/partner#home=1",
      "provider/wecom#cellular=1",
      "provider/hot#home=1",
      "provider/yes#home=1",
      "provider/bezeq#home=1",
      "provider/sting-tv#home=1",
      "provider/hot-energy#electricity=0",
      "provider/bezeq-energy#electricity=0",
    ],
  );
});

/*
 * ⚠️ מה שסוגר את הפער: אין בקטלוג החי משטח לא-חשמלי שציר המחיר שלו
 * מתמוטט, ולכן התנאי החדש אינו מכבה דבר. הבדיקה מקבעת את ההיעדר
 * הזה, כך שרענון שייצור משטח כזה ייראה כאן ולא על המסך.
 */
test("אף משטח לא-חשמלי אינו מתמוטט לנקודה אחת על ציר המחיר", () => {
  for (const [name, list] of SURFACES) {
    if (list[0].category === "electricity") continue;
    const bounds = priceBoundsOf(list.filter((p) => matchesFilters(p, EMPTY, "maxPrice")));
    assert.notEqual(bounds, null, name);
    assert.ok(bounds.max > bounds.min, `${name}: ${bounds.min}..${bounds.max}`);
  }
});

/*
 * ⚠️ ובחשמל `priceBoundsOf` מחזיר `null` ממילא (אין `price`), ולכן
 * הענף כבוי משני טעמים: `!isElectric` וגם ההיעדר. שלושת משטחי החשמל
 * מראים כרטיס בזכות שבבי החברה והסוג בלבד.
 */
test("בחשמל ציר המחיר אינו קיים כלל", () => {
  for (const [name, list] of SURFACES) {
    if (list[0].category !== "electricity") continue;
    assert.equal(priceBoundsOf(list), null, name);
  }
});

/*
 * ⚠️ רשימה שציר המחיר שלה מתמוטט, עם ספק אחד וסוג אחד, הייתה
 * מחזירה `true` ומרנדרת `div` ריק מתחת ל"סינון" ול"נקה הכל". זה
 * הפקד-שאינו-שם שההערה על השער נכתבה כדי לסגור.
 */
test("ציר שמתמוטט, ספק אחד וסוג אחד — הכרטיס יורד", () => {
  const one = ALL.find((p) => p.category === "cellular" && typeof p.price === "number");
  const flat = [one, { ...one, id: `${one.id}X` }];
  const bounds = priceBoundsOf(flat);
  assert.ok(bounds != null && bounds.max === bounds.min, "הציר באמת מתמוטט");
  assert.equal(hasAnyFilterControl(flat, EMPTY), false);
});
