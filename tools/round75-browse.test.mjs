/**
 * סבב 75 — סוג הלקוח שהודפס פעמיים על אותו כרטיס.
 *
 * התיקון שהעביר את שבב הסוג בחשמל מ-`pkg.type` ל-`spec.customerType`
 * (כדי לסיים "שלושה איותים לעובדה אחת") הפך את השבב להעתק מדויק של
 * האריח `מיועד ל`, ש-`cardStats` מדפיס מאותו שדה בדיוק. השער שהיה שם,
 * `badges.includes(type)`, בדק את מערך התגים — כלומר את המשטח האחד שבו
 * הכפילות לא נוצרה. כל 19 מסלולי החשמל הדפיסו את העובדה פעמיים.
 *
 * ⚠️ אפס תזוזה במספרים: הכפילות היא משטח תצוגה בלבד. הבריכה
 * והבחירות מקובעות ב-`round75-savings.test.mjs`.
 */
import assert from "node:assert/strict";
import Module from "node:module";
import { test } from "node:test";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

/*
 * ⚠️ `src/app/lp/actions.ts` מוחלף — ראה `lpBrowse.test.mjs` לנימוק
 * המלא (מודול `"use server"` עם `await` ברמת המודול, ש-tsx אינו יכול
 * לקמפל ל-CJS; שרשרת הייבוא היא `PackageCard → LeadForm → ../actions`).
 */
const loadModule = Module._load;
Module._load = function (request, parent, isMain) {
  if (/(^|[\/])actions(\.ts)?$/.test(request)) {
    return { __esModule: true, submitLandingLead: async () => ({ ok: true }) };
  }
  return loadModule.call(this, request, parent, isMain);
};

const { basePackages, listable } = await import("../src/app/lp/catalog/catalog.ts");
const { cardStats } = await import("../src/app/lp/catalog/format.ts");
const { PackageCard } = await import("../src/app/lp/ui/PackageCard.tsx");

const ALL = listable(basePackages());
const ELECTRIC = ALL.filter((p) => p.category === "electricity");

const chipsOf = (pkg) => {
  const html = renderToStaticMarkup(
    React.createElement(PackageCard, { pkg, onCompareToggle() {} }),
  );
  // שורת השבבים היא ה-div הראשון בכרטיס, עד לכותרת h3.
  const head = html.slice(0, html.indexOf("<h3"));
  return [...head.matchAll(/rounded-full[^>]*>([^<]+)</g)].map((m) => m[1].trim());
};

test("אף מסלול חשמל אינו מדפיס את סוג הלקוח פעמיים", () => {
  assert.ok(ELECTRIC.length > 0, "חייבים להיות מסלולי חשמל בקטלוג");

  const offenders = [];
  for (const pkg of ELECTRIC) {
    const tiles = cardStats(pkg).map((s) => s.value);
    const dupes = chipsOf(pkg).filter((c) => tiles.includes(c));
    if (dupes.length) offenders.push(`${pkg.id}:${dupes.join("|")}`);
  }

  assert.deepEqual(offenders, []);
});

/**
 * ⚠️ והשבב לא נעלם — הוא רק הפסיק לחזור על עצמו. id 152 הייתה המקרה
 * שנמדד: "לקוח פרטי" בשורת השבבים ושוב באריח `מיועד ל`.
 */
test("id 152 מוסרת את סוג הלקוח פעם אחת, באריח", () => {
  const p = ELECTRIC.find((x) => String(x.id) === "152");
  assert.ok(p, "id 152 חייבת להיות בקטלוג");

  assert.ok(
    cardStats(p).some((s) => s.caption === "מיועד ל" && s.value === "לקוח פרטי"),
    "האריח הוא המשטח שנשאר",
  );
  assert.ok(!chipsOf(p).includes("לקוח פרטי"), "ובשורת השבבים הוא לא חוזר");
});

/**
 * ⚠️ ובסלולר ובבית השבב הוא המשטח ה**יחיד** שמוסר את הסוג — שם
 * `cardStats` אינו מדפיס אותו, ולכן השער החדש אינו משתיק דבר.
 */
test("בסלולר ובבית השער אינו משתיק אף שבב", () => {
  const silenced = [];
  for (const pkg of ALL) {
    if (pkg.category === "electricity") continue;
    const type = typeof pkg.type === "string" ? pkg.type.trim() : "";
    if (!type) continue;
    if (cardStats(pkg).some((s) => s.value === type)) silenced.push(String(pkg.id));
  }

  assert.deepEqual(silenced, []);
});
