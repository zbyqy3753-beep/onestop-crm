import assert from "node:assert/strict";
import Module from "node:module";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/*
 * ⚠️ אותו stub שבראש `tools/round46-browse.test.mjs` — השרשרת
 * `CatalogBrowser → PackageCard → LeadForm → ../actions` מגיעה למודול
 * `"use server"` ש-tsx אינו יכול לקמפל.
 */
const loadModule = Module._load;
Module._load = function (request, parent, isMain) {
  if (/(^|[\/])actions(\.ts)?$/.test(request)) {
    return { __esModule: true, submitLandingLead: async () => ({ ok: true }) };
  }
  return loadModule.call(this, request, parent, isMain);
};

const { basePackages, listable } = await import("../src/app/lp/catalog/catalog.ts");
const { hasAnyFilterControl } = await import("../src/app/lp/ui/CatalogBrowser.tsx");

const SRC = readFileSync(new URL("../src/app/lp/ui/CatalogBrowser.tsx", import.meta.url), "utf8");
const ALL = listable(basePackages());
const NO_FILTERS = { providers: [], types: [], maxPrice: null };

/*
 * סבב 81, `CatalogBrowser.tsx`. אפס שינוי התנהגות: שתי הערות באותו
 * קובץ סתרו זו את זו על אותה שאלה, ואחת מהן טענה טענה שגויה על
 * הנתון. ההערה היא מה שהקורא הבא ייסמך עליו, ולכן היא תוקנה —
 * והבדיקה הזו מקבעת את המדידה שמכריעה ביניהן.
 */

test("סבב 81: שני עמודי ספק מאבדים את כרטיס הסינון, לא אחד", () => {
  /*
   * ⚠️ ההערה בקובץ טענה ש-`hot-energy` "נושא `typeFacets` באורך 2
   * ולכן ניצל", ושֶ-`bezeq-energy` הוא "המקרה היחיד בנתוני הקטלוג של
   * היום". המדידה מכחישה: שניהם מאבדים את הכרטיס. ההתנהגות עצמה
   * מתועדת כמכוונת בהערה על `typeKey`, ולכן כאן מקובעת רק הספירה.
   */
  const lost = [];
  for (const slug of [...new Set(ALL.map((p) => p.provider.slug))]) {
    const mine = ALL.filter((p) => p.provider.slug === slug);
    for (const c of [...new Set(mine.map((p) => p.category))]) {
      const pkgs = mine.filter((p) => p.category === c);
      if (!hasAnyFilterControl(pkgs, NO_FILTERS)) lost.push(`${slug}#${c}:${pkgs.length}`);
    }
  }
  assert.deepEqual(lost.sort(), ["bezeq-energy#electricity:3", "hot-energy#electricity:4"]);
});

test("סבב 81: שלוש הלשוניות הראשיות שומרות על כרטיס הסינון", () => {
  for (const c of ["cellular", "home", "electricity"]) {
    const pkgs = ALL.filter((p) => p.category === c);
    assert.equal(hasAnyFilterControl(pkgs, NO_FILTERS), true, `הלשונית ${c} איבדה את הכרטיס`);
  }
});

test("סבב 81: ההערה נוקבת בשני העמודים, לא באחד", () => {
  /*
   * ⚠️ אין כאן שער על הנוסח הישן: ההערה המתוקנת **מצטטת** אותו
   * במכוון (זו הקונבנציה בקובץ — לתעד מה היה שגוי), ולכן חיפוש
   * המחרוזת היה נכשל על התיקון עצמו. מה שמקובע הוא שההערה שמעל
   * השער נוקבת בשני העמודים שהמדידה למעלה מצאה.
   */
  assert.match(SRC, /bezeq-energy#electricity/, "ההערה אינה נוקבת ב-bezeq-energy");
  assert.match(SRC, /hot-energy#electricity/, "ההערה אינה נוקבת ב-hot-energy");
});
