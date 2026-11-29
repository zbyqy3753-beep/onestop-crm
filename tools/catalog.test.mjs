import assert from "node:assert/strict";
import { test } from "node:test";

import {
  afterPrice,
  basePackages,
  byPrice,
  cheapest,
  disclosedRiseCount,
  displayName,
  electricityRank,
  hasKnownAfterPrice,
  highlights,
  isListable,
  isMoney,
  listableCounts,
  logicName,
  providers,
  serviceCounts,
} from "../src/app/lp/catalog/catalog.ts";
import { isComparable } from "../src/app/lp/catalog/savings.ts";
import { catalog } from "../src/app/lp/catalog/catalog.ts";
import {
  cardStats,
  compareRows,
  dataLabel,
  detailRows,
  discountIsCapped,
  discountScope,
  headlineValue,
  heroRiseLine,
  priceNote,
  PROMO_PERIOD_TEXT,
  promoRise,
  shekels,
  speedLabel,
} from "../src/app/lp/catalog/format.ts";

/*
 * ⚠️ הבדיקות רצות מול **הקטלוג האמיתי** (`packages.json`) ולא מול נתוני
 * בדיקה, ומשמעות כישלון כאן היא "הרענון האחרון של הקטלוג הפיל רשומה" —
 * לא בהכרח "מישהו שבר את הקוד".
 *
 * ⚠️ הקטלוג נכנס לקוד דרך `as unknown as Catalog`, כלומר **אין ולידציה
 * בזמן ריצה**. `isListable` הוא השער היחיד שכל החבילות עוברות בו, והוא
 * מפיל רשומה פגומה בשקט — בכוונה, כדי שלא יוצג `NaN` לגולש. השקט הזה
 * הוא גם הסכנה: עד היום אף נתיב בקוד לא השווה בין מספר החבילות שהקובץ
 * מצהיר עליו (`catalog.counts`) לבין מספר החבילות שהדף באמת מציג, ולכן
 * רענון שמפיל עשרים חבילות היה עובר בלי מילה. הבדיקות כאן הופכות את
 * הנפילה השקטה לכישלון בשם.
 */

const PACKAGES = basePackages();

/*
 * שלוש הרשומות שנופלות היום, כולן פגמי מחלץ ולא באגים בקוד:
 *
 *   18  `*2* 3 קווים ב99`      — `price: 0`, המחיר האמיתי (99) נשאר בשם בלבד
 *   22  `3 קווים ב 92.70 *2*`  — `price: 0`, המחיר האמיתי (92.70) נשאר בשם בלבד
 *   144 `סלקום אנרגי עובדי תע` — `discountPercent: null`, השם נקטע באמצע מילה
 *
 * ⚠️ אל תשלימו את 144 מ-`rawPriceField`. הערך שם הוא 6 ונראה כמו התשובה,
 * אבל באותו שדה יושב 15 בשתי רשומות שההנחה שלהן 8 ו-20 (ids 143, 150) —
 * כלומר השדה אינו אחוז ההנחה, והשלמה ממנו תפרסם אחוז שגוי באתר השוואה.
 *
 * הרשימה הזו היא חוב ידוע ולא היתר כללי: רשומה **חדשה** שתיפול תכשיל.
 *
 * ⚠️ `id` הוא **מחרוזת** בקטלוג ולא מספר. רשימה שנכתבת כמספרים לא
 * תתאים לאף רשומה, וכל השלוש יידווחו כנפילות חדשות.
 */
const KNOWN_UNLISTABLE = new Set(["18", "22", "144"]);

test("קטלוג: אף חבילה חדשה לא נופלת בשקט מהשער", () => {
  const dropped = PACKAGES.filter((p) => !isListable(p)).map((p) => p.id);
  const unexpected = dropped.filter((id) => !KNOWN_UNLISTABLE.has(id));

  assert.deepEqual(
    unexpected,
    [],
    `רשומות שהרענון האחרון הפיל ואינן ברשימת החוב הידוע: ${unexpected.join(", ")}`,
  );
});

test("קטלוג: חבילה שתוקנה יורדת מרשימת החוב", () => {
  const dropped = new Set(PACKAGES.filter((p) => !isListable(p)).map((p) => p.id));
  const fixed = [...KNOWN_UNLISTABLE].filter((id) => !dropped.has(id));

  assert.deepEqual(
    fixed,
    [],
    `רשומות שכבר תקינות ויש למחוק מ-KNOWN_UNLISTABLE: ${fixed.join(", ")}`,
  );
});

test("קטלוג: הפער בין מה שהקובץ מצהיר למה שהדף מציג הוא בדיוק החוב הידוע", () => {
  const shown = listableCounts(PACKAGES);

  assert.equal(
    catalog.counts.total - shown.total,
    KNOWN_UNLISTABLE.size,
    `הקובץ מצהיר ${catalog.counts.total} חבילות והדף מציג ${shown.total}`,
  );
});

/*
 * ⚠️ הבדיקה שמעל השוותה **סכומים בלבד**, ולכן רענון שמעביר חבילה
 * מקטגוריה לקטגוריה עובר אותה בשקט: הסך נשאר 109 וההפרש נשאר 3.
 * שלושת השדות הפר-קטגוריים של `listableCounts` לא נקראו באף מקום —
 * חושבו בכל קריאה ונזרקו — ולכן גם לא היה מי שיתפוס את זה.
 *
 * ⚠️ וגם: `catalog.counts.total` מול אורך המערך בפועל. הכותרת מגיעה
 * מהמחלץ ולא נספרת מהקובץ, כלומר היא יכולה להיות פשוט שגויה.
 */
test("קטלוג: הכותרת שהקובץ מצהיר תואמת את מה שיש בו בפועל, בכל קטגוריה", () => {
  assert.equal(catalog.counts.total, PACKAGES.length, "הסך המוצהר אינו אורך המערך");

  for (const category of ["cellular", "home", "electricity"]) {
    assert.equal(
      catalog.counts[category],
      PACKAGES.filter((p) => p.category === category).length,
      `הסך המוצהר ל-${category} אינו תואם את הרשומות בפועל`,
    );
  }

  /*
   * ⚠️ והחצי הפר-קטגוריאלי חייב להשוות מספר **גלוי** למשהו שאינו זז
   * יחד איתו. הגרסה הקודמת השוותה `counts[category]` לרשומות שאותו
   * רענון כתב — שני אגפים שזזים יחד — ואחריה אסרציה שהיא טאוטולוגיה
   * לכל קטלוג שבו `category` הוא אחד משלושת הערכים המוצהרים. אומת:
   * העברת id 40 מ-`cellular` ל-`home` עם `counts` מעודכן עברה את
   * שלושתן, בעוד הסלולר הגלוי צנח 55 → 54 בשקט. העוגן היחיד שאינו
   * נגזר מהקטלוג הוא **החוב הידוע**, ולכן ההפרש נמדד מולו בכל קטגוריה
   * בנפרד — וכך גם רשומה שעוברת קטגוריה מפילה את הבדיקה.
   */
  const shown = listableCounts(PACKAGES);
  const debtIn = (category) =>
    [...KNOWN_UNLISTABLE].filter(
      (id) => PACKAGES.find((p) => p.id === id)?.category === category,
    ).length;

  for (const category of ["cellular", "home", "electricity"]) {
    assert.equal(
      catalog.counts[category] - shown[category],
      debtIn(category),
      `ההפרש בין המוצהר לגלוי ב-${category} (${catalog.counts[category]} → ${shown[category]}) אינו החוב הידוע בקטגוריה`,
    );
  }

  assert.equal(
    debtIn("cellular") + debtIn("home") + debtIn("electricity"),
    KNOWN_UNLISTABLE.size,
    "רשומה מרשימת החוב הידוע נעלמה מהקטלוג או שינתה קטגוריה",
  );
});

/*
 * ⚠️ `disclosedRiseCount` מתועדת כ"נתון האמון של הדף" — כמה חבילות
 * מצהירות על עליית מחיר בטקסט — ולא היה לה **אף קורא** בכל עץ המקור.
 * כלומר רענון שמחצה אותה היה בלתי נראה. הבדיקה כאן היא הקורא היחיד
 * שלה, והיא מנוסחת כטווח ולא כמספר מדויק: המטרה היא לתפוס קריסה
 * (המחלץ הפסיק להביא `description`), לא לנעול את הקטלוג על ערך.
 */
test("קטלוג: מונה ההצהרות על עליית מחיר אינו קורס ברענון", () => {
  const n = disclosedRiseCount(PACKAGES);
  const shown = listableCounts(PACKAGES).total;

  assert.ok(Number.isInteger(n) && n >= 0, `מונה לא תקין: ${n}`);
  assert.ok(n <= shown, `${n} הצהרות מתוך ${shown} חבילות גלויות`);
  assert.ok(n >= 10, `רק ${n} חבילות מצהירות על עלייה — המחלץ כנראה הפסיק להביא תיאורים`);
});

/*
 * השער בודק `typeof === "number"` ולא `!= null` בדיוק בגלל התרחיש הזה:
 * `"39.9" > 0` הוא `true`, ולכן מחיר שיישאב פעם אחת כמחרוזת היה עובר
 * שער רופף, מגיע ל-`shekels()` ומוצג לגולש כ-`NaN`. כאן זה נתפס בשם.
 */
test("קטלוג: שדות מספריים לא נשאבו כמחרוזת", () => {
  const offenders = [];
  for (const p of PACKAGES) {
    for (const field of ["price", "priceAfterPromo", "discountPercent"]) {
      const v = p[field];
      if (v != null && typeof v !== "number") {
        offenders.push(`${p.id}.${field}=${JSON.stringify(v)}`);
      }
    }
  }

  assert.deepEqual(offenders, [], `שדות מספריים שהגיעו כמחרוזת: ${offenders.join(", ")}`);
});

test("קטלוג: המזהים ייחודיים", () => {
  const seen = new Set();
  const dupes = [];
  for (const p of PACKAGES) {
    if (seen.has(p.id)) dupes.push(p.id);
    seen.add(p.id);
  }

  assert.deepEqual(dupes, [], `מזהים כפולים: ${dupes.join(", ")}`);
});

test("תצוגה: יחיד ורבים — אין אריח שאומר \"1 ממירים\"", () => {
  // ⚠️ בדיוק השגיאה שההערה על `lineTiers` מזהירה מפניה, רק שהיא
  // הייתה חיה: id 70 הוא ממיר אחד והכרטיס הכריז "1 ממירים".
  /*
   * ⚠️ והצורה השלישית: מספר שהרשומה מצהירה עליו כ**מקסימום** אינו
   * מספר הממירים הכלולים. id 89 ("מקסימום עד 7 ממירים ללקוח", ממיר
   * ראשון בלבד ללא עלות) הדפיס "7 ממירים כלולים" — ושורת "ממיר נוסף
   * ₪15" יושבת על אותו כרטיס. התווית אינה אומרת "כלולים" על מה שאינו
   * כלול, והערך נושא את ה-"עד" כמו כל שדה אחר שהפרוזה מתנה.
   */
  /*
   * ⚠️ היחיד/רבים נגזר מה**ערך המודפס**, לא מ-`p.spec.converters`.
   * סבב 68 הוסיף קורא פרוזה (`convertersInProse`), ומאז השדה אינו
   * המקור היחיד לאריח: id 157 ("ממיר 1 כלולים במחיר") נושאת
   * `converters: null` ובכל זאת מדפיסה "1". הגזירה מהשדה הכריזה
   * עליה "ממירים כלולים" מול ערך "1" — כלומר הבדיקה עצמה הייתה
   * הופכת למקור ה"1 ממירים" שהיא נכתבה לאסור.
   *
   * והאינווריאנט שנגזר מהערך הוא גם החזק מהשניים: הכיתוב חייב
   * להסכים עם מה שהגולש קורא לידו, ולא עם השדה שמאחוריו. ראה
   * [[lp-round64-fixed-and-rejected]] — מודל שהבדיקה מחזיקה הוא
   * עצמו קוד שמתיישן.
   */
  for (const p of PACKAGES.filter((x) => x.category === "home" && isListable(x))) {
    const tile = cardStats(p).find((s) => s.caption.startsWith("ממיר"));
    if (!tile) continue;
    const capped = tile.value.startsWith("עד ");
    const singular = tile.value === "1";
    assert.equal(
      tile.caption,
      capped ? "ממירים (מקסימום)" : singular ? "ממיר כלול" : "ממירים כלולים",
      `${p.id}: ${tile.value} ${tile.caption}`,
    );
  }

  // id 89 הוא הרשומה שבשבילה השער נכתב — אם רענון מוציא אותה, הבדיקה
  // שמעליה נשארת ריקה מתוכן והשער הזה מתריע על כך במקום להישען עליה.
  const capped = PACKAGES.filter((x) => x.category === "home" && isListable(x)).filter((p) =>
    cardStats(p).some((s) => s.caption === "ממירים (מקסימום)"),
  );
  assert.deepEqual(
    capped.map((p) => `${p.id}:${cardStats(p).find((s) => s.caption === "ממירים (מקסימום)").value}`),
    ["89:עד 7"],
  );
});

/*
 * ⚠️ `speedLabel` מקבלת את הרשומה **וגם** את המפרט מאז שער ה-"עד"
 * (`proseCapsAt`), ושתי הבדיקות שמשתמשות בה נשארו עם קריאה
 * בת-ארגומנט אחד: ה-`spec` הגיע במקום ה-`pkg`, `pkg.spec` היה
 * `undefined`, ושתיהן נפלו על `TypeError` במקום לבדוק את מה שנכתבו
 * לבדוק. רשומה בלי פרוזה כלל, כדי שהשער לא יוסיף "עד" למספר סינתטי.
 */
const NO_PROSE = { name: "", description: null, benefits: null };
const speedOf = (spec) => speedLabel(NO_PROSE, spec);

test("תצוגה: שתי המהירויות נשארות שלמות ביחידה שנבחרה", () => {
  // ⚠️ `{1000, 100}` — 15 מתוך 33 חבילות הבית — הוצג כ-"1/0.1Gb".
  assert.equal(speedOf({ downloadMbps: 1000, uploadMbps: 100 }), "1,000/100Mbps");
  assert.equal(speedOf({ downloadMbps: 1000, uploadMbps: 1000 }), "1/1Gbps");
  assert.equal(speedOf({ downloadMbps: 500, uploadMbps: 50 }), "500/50Mbps");
  /*
   * ⚠️ מהירות בודדת נשארת ב-Mb. היחידה נבחרה לכל חבילה בנפרד, ולכן
   * id 92 (`{1000, null}`) הודפס "1Gb" בשורה שמעל id 73 (`{1000, 100}`)
   * שהודפס "1,000/100Mb" — אותה מהירות הורדה, כ-1 מול 1,000.
   */
  assert.equal(speedOf({ downloadMbps: 2000, uploadMbps: null }), "2,000Mbps");
  assert.equal(speedOf({ downloadMbps: 3000, uploadMbps: 2000 }), "3/2Gbps");
  /*
   * ⚠️ "שלמות" היא חלוקה ב-1000, לא `>= 1000`. `{1500, 1000}` עבר את
   * התנאי הקודם והוצג כ-"1.5/1Gb" — המספר הגדול כשבר, אותה קריאה
   * שגויה שהבדיקה הזו נכתבה כדי למנוע. ו-`{1000.5, …}` הוא אובדן דיוק
   * ממש: `nf` מעגל לשלוש ספרות ולכן החלוקה הדפיסה 1.001 במקום 1000.5.
   */
  assert.equal(speedOf({ downloadMbps: 1500, uploadMbps: 1000 }), "1,500/1,000Mbps");
  assert.equal(speedOf({ downloadMbps: 1500, uploadMbps: null }), "1,500Mbps");
  assert.equal(speedOf({ downloadMbps: 1000.5, uploadMbps: 1000.5 }), "1,000.5/1,000.5Mbps");
  for (const p of PACKAGES.filter((x) => x.category === "home" && isListable(x))) {
    const label = speedLabel(p, p.spec);
    if (label == null) continue;
    assert.ok(!/(^|[^\d])0\./.test(label), `${p.id}: מהירות שברית ב-${label}`);
  }
});

test("תצוגה: שום כרטיס לא מדפיס אותה עובדה פעמיים", () => {
  // ⚠️ 43 מתוך 106 הכרטיסים חזרו ואמרו ב"פרטים מלאים" את מה
  // שהאריח שמעליהם כבר אמר, באותו ניסוח בדיוק.
  // `מהירות (הורדה/העלאה)` נשארה במודע: רק התווית הזו אומרת מי מהם ההורדה.
  const offenders = [];
  for (const p of PACKAGES.filter(isListable)) {
    const tiles = cardStats(p);
    for (const r of detailRows(p)) {
      if (r.label === "מהירות (הורדה/העלאה)") continue;
      if (tiles.some((t) => t.value === r.value && (t.caption === r.label || r.label.includes(t.caption)))) {
        offenders.push(`${p.id}: ${r.label}=${r.value}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `עובדה שהודפסה פעמיים: ${offenders.join(", ")}`);
});

test("תצוגה: אותה **עובדה** לא נאמרת פעמיים גם בניסוח שונה", () => {
  /*
   * ⚠️ הבדיקה שמעליה משווה מחרוזות, ולכן "מונה חכם" באריח מול
   * "מונה חכם בלבד" בשורה חמקו ממנה — אותה עובדה בדיוק, בשני
   * ניסוחים, על 7 מתוך 18 מסלולי החשמל. הבדיקה הזו ממפה נושאים
   * ולא טקסט: אם האריח כבר דיבר על הנושא, השורה לא נכתבת.
   */
  const SUBJECTS = [
    { row: "סוג מונה", tiles: ["נדרש", "מתאים ל"] },
    { row: "שעות ההנחה", tiles: ["שעות ההנחה", "מתי ההנחה חלה"] },
    { row: "עלות התקנה", tiles: ["התקנה"] },
    { row: "דקות לחו״ל", tiles: ["דקות לחו״ל"] },
  ];
  const offenders = [];
  for (const p of PACKAGES.filter(isListable)) {
    const captions = new Set(cardStats(p).map((t) => t.caption));
    for (const r of detailRows(p)) {
      const subject = SUBJECTS.find((x) => x.row === r.label);
      if (subject && subject.tiles.some((c) => captions.has(c))) {
        offenders.push(`${p.id}: ${r.label}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `נושא שנאמר פעמיים: ${offenders.join(", ")}`);
});

/*
 * ⚠️ אותו כלל, על רשומה **שאינה בקטלוג**.
 *
 * הבדיקה שמעליה רצה על הקטלוג האמיתי, ובו אין אף מסלול חשמל שנושא
 * `allHours: true` **וגם** `hoursText` — ולכן היא עברה בזמן ש-`detailRows`
 * הכיר בשער רק בתווית "שעות ההנחה" ולא ב-"מתי ההנחה חלה". רשומה כזו
 * קיבלה אריח "כל השעות" ומתחתיו שורה "שעות ההנחה: 23:00-07:00": אותה
 * עובדה פעמיים, ובשתי תשובות שסותרות זו את זו. `smartMeterRequired`
 * כבר נבדק מול שתי התוויות; זו הייתה חוסר עקביות ולא החלטה.
 */
test("תצוגה: 'כל השעות' באריח מונע את שורת שעות ההנחה גם בניסוח האחר", () => {
  const elec = (spec) => ({
    id: "synthetic",
    category: "electricity",
    priceModel: "discount",
    price: null,
    discountPercent: 10,
    spec: {
      discountPercent: 10,
      allHours: false,
      hoursText: null,
      customerType: "private",
      commitment: null,
      smartMeterRequired: null,
      maxMonthlyBill: null,
      ...spec,
    },
  });

  const both = elec({ allHours: true, hoursText: "23:00-07:00" });
  assert.deepEqual(
    cardStats(both).map((s) => [s.caption, s.value]),
    [["מתי ההנחה חלה", "כל השעות"], ["מיועד ל", "לקוח פרטי"]],
  );
  assert.deepEqual(detailRows(both).filter((r) => r.label === "שעות ההנחה"), []);

  // ובלי `allHours` השורה **כן** נדרשת — היא פשוט עולה לאריח.
  const hoursOnly = elec({ hoursText: "23:00-07:00" });
  assert.equal(cardStats(hoursOnly)[0].caption, "שעות ההנחה");
  assert.deepEqual(detailRows(hoursOnly).filter((r) => r.label === "שעות ההנחה"), []);
});

test("תצוגה: עמלה שאינה מספר מדרדרת לקו מפריד ולא מפילה את הדף", () => {
  // ⚠️ `isListable` שומר על `price` ו-`discountPercent` בלבד. כל העמלות
  // מגיעות ל-`shekels` בלי שער, ומחרוזת הפילה שם את רינדור השרת השלם.
  assert.equal(shekels("49.9"), "—");
  assert.equal(shekels(NaN), "—");
  assert.equal(shekels(undefined), "—");
  assert.equal(shekels(49.9), "₪49.9");
  assert.equal(shekels(0), "₪0");
});

/* ────────────────────────────────────────────────────────────────────────────
 * חלק ב': המספר מול הפרוזה של אותה רשומה
 *
 * ⚠️ הבדיקות שלמעלה שומרות על השער (`isListable`) ועל התצוגה. הן **לא**
 * שואלות אף פעם אם המספר ששלף המחלץ מסכים עם המשפט שהמחלץ עצמו שמר
 * לצידו. כל רשומה בקטלוג נושאת את המקור שלה (`name` / `description` /
 * `benefits`), ולכן סתירה בין השניים ניתנת לגילוי כאן — בלי גישה ל-CRM
 * ובלי לנחש מה הערך הנכון.
 *
 * ⚠️ אי אפשר **לתקן** את הפגמים האלה: הקטלוג נשאב ממערכת שדורשת התחברות
 * אנושית, רענון חסום, ו-`packages.json` נכתב מחדש בכל רענון — תיקון ידני
 * בו נמחק. מה שכן אפשר הוא לגדר אותם: כל רשימת חוב כאן היא **בדיוק**
 * מה שהקטלוג הנוכחי מכיל, ורשומה חדשה שתיפגם תכשיל בשם.
 *
 * ⚠️ כל רשימות החוב הן מחרוזות. `id` בקטלוג הוא מחרוזת ולא מספר.
 */

/*
 * ⚠️ `logicName` ולא `p.name`. `PACKAGES` הוא `basePackages()`, כלומר
 * השמות שם **מנוקים** — ו-`displayName` זורק בדיוק את מה שהבדיקות כאן
 * מחפשות: `*2*` נמחק (id 18 "*2* 3 קווים ב99", id 22, id 29, id 51),
 * וכל מה שאחרי `[line]` נקטע (id 36). כלומר כל רשימת חוב כאן חושבה מול
 * טקסט שהקוד עצמו לא קורא — כל המסננים ב-`savings.ts` עוברים דרך
 * `logicName`, שמחזיר את `rawName` הגולמי. שם שנושא מחיר מבצע או מספר
 * קווים הוא דפוס קיים בקטלוג הזה, ולכן הבדיקה חייבת לראות את אותו
 * טקסט שהקוד רואה.
 *
 * ⚠️ היום שתי הגרסאות מניבות **אותן** חמש רשימות חוב בדיוק (הטקסט
 * שהניקוי זורק אינו נושא מספרים רלוונטיים), ולכן התיקון אינו משנה אף
 * ציפייה כאן — הוא סוגר את הפער לרענון הבא.
 */
const norm = (s) => String(s ?? "").replace(/\s+/g, " ");
const proseOf = (p) => norm([logicName(p), p.description ?? "", p.benefits ?? ""].join(" "));
const nums = (re, txt) => [...new Set([...txt.matchAll(re)].map((m) => Number(m[1].replace(/,/g, ""))))];

/**
 * משווה רשימת ממצאים לרשימת החוב הידוע ומפרידה בין השתיים:
 * ממצא **חדש** הוא רענון שהרחיב את הפגם, וממצא שנעלם הוא רשומה
 * שהתוקנה ויש למחוק אותה מהרשימה כדי שהיא לא תישאר היתר ריק.
 */
const expectFlags = (actual, expected, what) => {
  const a = [...actual].sort();
  const e = [...expected].sort();
  const added = a.filter((x) => !e.includes(x));
  const gone = e.filter((x) => !a.includes(x));
  assert.deepEqual(
    { added, gone },
    { added: [], gone: [] },
    `${what} — חדשות: ${added.join(", ") || "אין"} | נעלמו (יש למחוק מרשימת החוב): ${gone.join(", ") || "אין"}`,
  );
};

/*
 * ⚠️ הבדיקה הקיימת על "שדות מספריים לא נשאבו כמחרוזת" מכסה שלושה שדות
 * בלבד (`price`, `priceAfterPromo`, `discountPercent`) — בדיוק אלה
 * ש-`isListable` שומר עליהם. כל **שאר** המספרים בקטלוג עוברים בלי שער:
 * `shekels()` מדרדר עמלה פגומה לקו מפריד, אבל `speedLabel` עושה
 * אריתמטיקה (`mbps / 1000`) ו-`nf.format` מדפיס את מה שקיבל. מחרוזת
 * ב-`downloadMbps` תדפיס מהירות שגויה לגולש בלי שאף שער יעצור אותה.
 */
test("קטלוג: גם שדות ה-spec והעמלות הם מספרים ולא מחרוזות", () => {
  const NUMERIC = [
    "dataGb", "minutes", "sms", "intlMinutes", "simCost", "connectionFee", "transferFee",
    "downloadMbps", "uploadMbps", "converters", "extraConverterCost", "extraExtenderCost",
    "installationCost", "channels", "maxMonthlyBill", "discountPercent",
  ];
  const offenders = [];
  for (const p of PACKAGES) {
    for (const f of NUMERIC) {
      const v = p.spec?.[f];
      if (v != null && (typeof v !== "number" || !Number.isFinite(v))) {
        offenders.push(`${p.id}.spec.${f}=${JSON.stringify(v)}`);
      }
    }
    for (const t of p.spec?.lineTiers ?? []) {
      for (const f of ["lines", "price"]) {
        if (typeof t[f] !== "number" || !Number.isFinite(t[f])) offenders.push(`${p.id}.lineTiers[].${f}=${JSON.stringify(t[f])}`);
      }
    }
    if (p.rawPriceField != null && typeof p.rawPriceField !== "number") {
      offenders.push(`${p.id}.rawPriceField=${JSON.stringify(p.rawPriceField)}`);
    }
  }

  assert.deepEqual(offenders, [], `שדות שאינם מספר: ${offenders.join(", ")}`);
});

/*
 * ⚠️ `unlimitedData` ו-`dataGb` מלאים **שניהם** בחמש רשומות WeCom, וכולן
 * נושאות את אותו 10000 — כלומר 10000 הוא הקידוד של המחלץ ל"חופשי" ולא
 * נפח אמיתי. `dataLabel` מעדיף את הדגל ולכן הגולש רואה "גלישה חופשית",
 * אבל כל מי שיקרא `dataGb` ישירות (מיון, סינון, השוואה) יראה חבילה של
 * 10 טרה ויציב אותה בראש כל דירוג נפח.
 */
test("קטלוג: 'גלישה חופשית' ו-dataGb לא סותרים זה את זה מעבר לחוב הידוע", () => {
  const KNOWN = ["19", "21", "93", "116", "117"];
  expectFlags(
    PACKAGES.filter((p) => p.spec?.unlimitedData && p.spec.dataGb).map((p) => p.id),
    KNOWN,
    "unlimitedData=true יחד עם dataGb",
  );
  for (const id of KNOWN) {
    assert.equal(
      PACKAGES.find((p) => p.id === id).spec.dataGb,
      10000,
      `${id}: ה-10000 הוא הקידוד של "חופשי"; ערך אחר הוא נפח אמיתי שצריך להיקרא`,
    );
  }
});

/*
 * ⚠️ `discountPercent` יושב **פעמיים** ברשומת חשמל: ברמה העליונה
 * (`isListable`, `byPrice` ו-`afterPrice` קוראים משם) ובתוך `spec`
 * (מקור האמת של הטיפוס). היום השניים זהים בכל 19 הרשומות, ולכן אף אחד
 * לא נאלץ לבחור ביניהם — רענון שיפריד ביניהם יגרום לדף למיין לפי מספר
 * אחד ולהציג מספר אחר, בלי שום שגיאה.
 */
test("קטלוג: אחוז ההנחה זהה ברמה העליונה וב-spec", () => {
  const offenders = PACKAGES.filter((p) => p.category === "electricity" && p.discountPercent !== p.spec.discountPercent)
    .map((p) => `${p.id}: top=${p.discountPercent} spec=${p.spec.discountPercent}`);

  assert.deepEqual(offenders, [], `אחוז הנחה לא מסונכרן: ${offenders.join(", ")}`);
});

/*
 * ⚠️ המלכודת של `rawPriceField`, מקובעת במספרים.
 *
 * ב-16 מתוך 19 רשומות החשמל `rawPriceField` שווה בדיוק ל-`discountPercent`,
 * ומי שיסתכל רק עליהן יסיק שהשדה **הוא** אחוז ההנחה — ואז ישלים ממנו את
 * 144 (שם הוא 6) ויפרסם 6% שאיש לא אמר. שלוש הרשומות למטה הן ההוכחה
 * שזה שגוי: ב-143 וב-150 יושב 15 בשדה בעוד ההנחה בפועל 8 ו-20.
 *
 * הבדיקה מקבעת את הוכחת הנגד. אם רענון עתידי ימחק אותה — למשל יתקן את
 * 143 ו-150 — הבדיקה תיפול, וזה בדיוק הרגע שבו מותר לשקול מחדש אם השדה
 * ניתן לקריאה.
 */
test("קטלוג: rawPriceField אינו אחוז ההנחה — הוכחת הנגד עדיין קיימת", () => {
  const counter = PACKAGES.filter((p) => p.category === "electricity")
    .filter((p) => p.rawPriceField != null && p.rawPriceField !== p.discountPercent)
    .map((p) => `${p.id}:raw=${p.rawPriceField}/disc=${p.discountPercent}`);

  expectFlags(counter, ["143:raw=15/disc=8", "150:raw=15/disc=20", "144:raw=6/disc=null"], "הוכחת הנגד של rawPriceField");
  assert.ok(
    counter.length >= 2,
    "פחות משתי סתירות — אין יותר הוכחה ש-rawPriceField אינו אחוז ההנחה, ואסור להשלים ממנו את 144 עד שמישהו יאמת מול ה-CRM",
  );
});

/*
 * ⚠️ מסלול חשמל שלא אומר **מתי** ההנחה חלה.
 *
 * `cardStats` מדפיס את אריח "מתי ההנחה חלה" רק כש-`allHours` דלוק או
 * כשיש `hoursText`. בשש רשומות שניהם ריקים, והכרטיס מכריז אחוז הנחה בלי
 * לומר על אילו שעות — בדף השוואת מחירים זו בדיוק ההשמטה שגורמת לגולש
 * להשוות מסלול לילה מול מסלול כל-היממה כאילו הם אותו דבר.
 */
/*
 * ⚠️ הבדיקות שמתחת קוראות את הפרוזה של הרשומה כראיה נגד המספר שלצידה,
 * ולכן הן חייבות לקרוא **את אותו טקסט שהקוד קורא**. `PACKAGES` מנוקה,
 * ו-`displayName` זורק גם `*2*` וגם כל מה שאחרי `[line]` — כלומר גרסה
 * שקוראת `p.name` מחשבת רשימות חוב מול טקסט שאף מסנן ב-`savings.ts`
 * לא רואה. הבדיקה הזו היא הנעילה: אם `proseOf` יחזור ל-`p.name`, היא
 * תיפול בשם במקום שחמש רשימות החוב ישתקו.
 */
test("בדיקות: הפרוזה שהבדיקות קוראות היא הגולמית, כמו בקוד", () => {
  const marked = PACKAGES.filter((p) => p.rawName);
  assert.ok(marked.length > 0, "אין רשומה שהניקוי שינה — הנעילה הזו חדלה מלבדוק");
  for (const p of marked) {
    assert.ok(
      proseOf(p).startsWith(norm(p.rawName)),
      `${p.id}: הפרוזה פותחת ב-${JSON.stringify(proseOf(p).slice(0, 40))} ולא בשם הגולמי`,
    );
  }
  // `*2*` ו-`[line]` הם בדיוק מה שהניקוי מוחק, והראיה היחידה של ids 18/22/29.
  const byId = new Map(PACKAGES.map((p) => [p.id, p]));
  assert.match(proseOf(byId.get("29")), /\*\s?2\s?\*/);
  assert.match(proseOf(byId.get("36")), /\[line\]/);
});

test("קטלוג: מסלול חשמל בלי שעות הנחה — בדיוק החוב הידוע", () => {
  expectFlags(
    PACKAGES.filter((p) => p.category === "electricity" && !p.spec.allHours && !p.spec.hoursText).map((p) => p.id),
    ["135", "139", "140", "141", "142", "144"],
    "מסלול חשמל בלי allHours ובלי hoursText",
  );
});

/*
 * ⚠️ כמות שסותרת את המשפט שלצידה.
 *
 * המחלץ שומר את הטקסט המקורי, ולכן `sms: 5000` על רשומה שכתוב בה
 * "3,000 SMS" הוא פגם שניתן להוכיח מהקובץ עצמו. ארבע רשומות WeCom
 * סותרות את עצמן בדיוק ככה, ובשני כיוונים הפוכים (93 גורעת, 116/117/121
 * מוסיפות) — כלומר זו טעות מחלץ ולא הטיה עקבית שאפשר לתקן בנוסחה.
 *
 * ⚠️ הרגקסים כאן מזהים את **הניסוח שקיים בקטלוג היום** ("3,000 SMS",
 * "5000הודעות", "750GBגלישה"). הם לא מנסים להבין כל משפט אפשרי: מטרתם
 * לתפוס התרחבות של חוב ידוע, לא לפרסר את הקטלוג מחדש.
 */
test("קטלוג: כמות SMS/דקות/גלישה לא סותרת את הטקסט של אותה רשומה", () => {
  const cell = PACKAGES.filter((p) => p.category === "cellular");
  const contradicts = (field, re, guard = () => true) =>
    cell
      .filter((p) => p.spec[field] != null && guard(p))
      .filter((p) => {
        const found = nums(re, proseOf(p));
        return found.length > 0 && !found.includes(p.spec[field]);
      })
      .map((p) => p.id);

  expectFlags(contradicts("sms", /(\d[\d,]*)\s*(?:הודעות|SMS|סמס)/gi), ["93", "116", "117", "121"], "sms סותר את הטקסט");
  expectFlags(contradicts("minutes", /(\d[\d,]*)\s*(?:דקות|דק['׳]\b)(?!\s*(?:שיחה\s*)?ל?חו)/g), ["2", "26", "28"], "minutes סותר את הטקסט");
  expectFlags(contradicts("intlMinutes", /(\d[\d,]*)\s*דק(?:ות|['׳])?\s*(?:שיחה\s*)?ל?חו/g), ["24"], "intlMinutes סותר את הטקסט");
  expectFlags(
    contradicts("dataGb", /(\d[\d,]*)\s*(?:GB|ג'?יגה)/gi, (p) => !p.spec.unlimitedData),
    ["36", "64"],
    "dataGb סותר את הטקסט",
  );
});

/*
 * ⚠️ `priceAfterPromo` שאין לו מקור באף מקום ברשומה.
 *
 * 12 רשומות נושאות מחיר-אחרי-הטבה שהמספר שלו **אינו מופיע ולו פעם אחת**
 * בשם, בתיאור או בהטבות של אותה רשומה: 90 מעגלת את 69.90 שבטקסט ל-69,
 * 11 כותבת 59.9 בזמן שהטקסט אומר 49.8, 1 כותבת 49.9 מול 49, ו-16, 28,
 * 70, 123 ואחרות נוקבות במספר שאין לו שום זכר ברשומה.
 *
 * זה הפגם המסוכן ביותר ברשימה: `hasKnownAfterPrice` מחזירה עליהן `true`,
 * כלומר מחשבון החיסכון סומך עליהן **יותר** מאשר על חבילה שכתבה את
 * העלייה בהערה חופשית — בדיוק ההפך מהאמת. מספר באתר השוואת מחירים
 * חייב להיות ניתן לייחוס למקור, וזו הבדיקה ששואלת את זה.
 *
 * ⚠️ הבדיקה מכוונת **נמוך בכוונה**: היא מחפשת את המספר בכל צורה, בלי
 * לדרוש ₪ או ש"ח לצידו. מספר שעובר אותה עדיין יכול להיות מיוחס לשורה
 * הלא נכונה (53 נוקבת ב-79 וב-79.90 באותו תיאור) — היא פוסלת רק את מה
 * שאי אפשר להגן עליו בכלל.
 */
test("קטלוג: priceAfterPromo ניתן לייחוס לטקסט של אותה רשומה", () => {
  const ANY_NUMBER = /(\d[\d,]*(?:\.\d+)?)/g;
  const unsourced = PACKAGES.filter((p) => p.category !== "electricity" && p.priceAfterPromo != null)
    .filter((p) => !nums(ANY_NUMBER, proseOf(p)).includes(p.priceAfterPromo))
    .map((p) => p.id);

  expectFlags(
    unsourced,
    ["1", "11", "114", "123", "16", "25", "28", "3", "35", "36", "70", "90"],
    "priceAfterPromo שאין לו מקור בטקסט",
  );
});

/*
 * ⚠️ `installationCost: 0` על רשומה שכתוב בה 499.
 *
 * 11 חבילות בית מצהירות התקנה ללא עלות בזמן שהתיאור שלהן אומר שהיא חינם
 * רק מעל 4 דירות, ו-499 ₪ לבית פרטי. `cardStats` מדפיס "ללא עלות" בלי
 * שום תנאי, ולכן הגולש שגר בבית פרטי רואה בדיוק את המספר ההפוך ממה
 * שיחויב. `HomeSpec` אינו יודע לייצג עלות מותנית, ולכן זה פגם שאין לו
 * תיקון בקוד — רק גידור.
 */
test("קטלוג: 'התקנה ללא עלות' שסותרת את התיאור — בדיוק החוב הידוע", () => {
  expectFlags(
    PACKAGES.filter((p) => p.category === "home" && p.spec.installationCost === 0 && /499/.test(p.description ?? "")).map((p) => p.id),
    ["102", "104", "107", "108", "109", "113", "115", "157", "158", "3", "92"],
    "installationCost=0 בזמן שהתיאור נוקב ב-499",
  );
});

/*
 * ⚠️ חבילה גלויה שאינה נספרת באף אחד מחמשת האריחים של "מה אנחנו משווקים".
 *
 * `serviceCounts` סופרת `cellular`, `internet`, `tv`, `bundle` ו-`electricity`
 * — ו-`hasPhone` אינו נקרא שם, ולא באף מקום אחר בשכבת הקטלוג. id 83
 * (בזק טלפון) היא חבילת טלפון בלבד, עוברת את `isListable`, מוצגת בכרטיס —
 * ונספרת באפס אריחים. הרצועה מכריזה מספרים שלא מסתכמים לקטלוג שהיא
 * מתארת. רשומה חדשה מאותו סוג תיעלם באותה שקיפות.
 */
test("קטלוג: כל חבילה גלויה נספרת לפחות באריח אחד של 'מה אנחנו משווקים'", () => {
  const uncounted = PACKAGES.filter(isListable)
    .filter((p) => p.category === "home" && !p.spec.hasTv && !p.spec.hasInternet)
    .map((p) => p.id);

  expectFlags(uncounted, ["83"], "חבילה גלויה שאינה נספרת באף אריח");
  assert.equal(
    PACKAGES.find((p) => p.id === "83").spec.hasPhone,
    true,
    "83 היא חבילת טלפון בלבד; `hasPhone` אינו נקרא היום בשום מקום בשכבת הקטלוג",
  );
});

/*
 * ⚠️ שתי שכבות באותו קוד לא יצהירו שני דברים סותרים על אותה רשומה.
 *
 * `isComparable` מתקנת נתון שגוי במקור: סטינג "החבילה המושלמת" (id 4)
 * רשומה `hasInternet: true` אף שהיא שירות סטרימינג בלבד, ולכן היא
 * נפסלת ממסלול הבית. `serviceCounts` — שמזין את הכרטיס "אינטרנט
 * וסיבים" — קראה את אותם שני דגלים בלי התיקון, וספרה 30 בעוד
 * המחשבון באותו עמוד ספר 29.
 *
 * הבדיקה מנוסחת כאינווריאנט בין שתי הפונקציות ולא על id 4, כדי
 * שתתפוס גם את התיקון הבא שיוחל על אחת מהן בלבד.
 */
test("קטלוג: הכרטיס 'אינטרנט' אינו סופר חבילה שהמחשבון מסרב לקרוא לה אינטרנט", () => {
  const counted = PACKAGES.filter(isListable).filter(
    (p) => p.category === "home" && p.spec?.hasInternet && p.type !== "TV",
  );

  assert.equal(serviceCounts(PACKAGES).internet, counted.length);

  // כל חבילה שנספרת כמשולבת חייבת להיות כזו שהמחשבון מוכן להשוות —
  // או להיפסל מסיבה אחרת שאינה "זו לא באמת אינטרנט".
  const bundles = counted.filter((p) => p.spec.hasTv);
  assert.equal(serviceCounts(PACKAGES).bundle, bundles.length);

  const tvTyped = bundles.filter((p) => p.type === "TV");
  assert.deepEqual(tvTyped, [], "חבילת TV נספרה כמשולבת");

  // והכיוון ההפוך: מה שהמחשבון מקבל חייב להיות בתוך מה שנספר.
  const accepted = PACKAGES.filter(isListable).filter((p) => isComparable(p, "home"));
  const countedIds = new Set(bundles.map((p) => p.id));
  const orphans = accepted.filter((p) => !countedIds.has(p.id)).map((p) => p.id);
  assert.deepEqual(orphans, [], `המחשבון משווה חבילות שהכרטיס אינו סופר: ${orphans.join(", ")}`);
});

/*
 * ⚠️ שתי רשומות שהגולש אינו יכול להבחין ביניהן.
 *
 * אחרי `displayName` שתי החבילות נקראות "Valentine's", אותו ספק, אותו
 * מחיר. ההבדל היחיד בקובץ הוא ש-51 היא ה-`*2*` — סימון פנימי של גרסה
 * שנייה — ושאין לה `description` ואין לה `sms`. בדף הן שני כרטיסים
 * זהים שאחד מהם פשוט מציג פחות. אתר השוואה שמראה את אותה חבילה פעמיים
 * מאבד אמון מהר יותר מכל מספר שגוי בודד.
 */
test("קטלוג: זוגות שהגולש אינו יכול להבחין ביניהם — בדיוק החוב הידוע", () => {
  /*
   * ⚠️ המחיר **אינו** חלק מהמפתח. כל עוד הוא היה בו, הבדיקה דרשה
   * ששני הכרטיסים יהיו זהים גם במחיר — ולכן תפסה רק את 50/51 ופספסה
   * בדיוק את המקרים שהיא מתארת: 23/24 ("כשר" על גולן, ₪25 מול ₪27.90)
   * ו-28/29 ("4 ב 130" על גולן, ₪34 מול ₪32). שני כרטיסים עם אותו שם
   * ואותו ספק הם בלתי-נבדלים לגולש **בגלל** שהמחיר שונה: אין בכותרת
   * שום דבר שמסביר למה.
   */
  const seen = new Map();
  for (const p of PACKAGES.filter(isListable)) {
    const k = [p.category, p.provider.slug, p.name].join("|");
    if (!seen.has(k)) seen.set(k, []);
    seen.get(k).push(p.id);
  }
  const pairs = [...seen.values()].filter((ids) => ids.length > 1).map((ids) => [...ids].sort().join("/"));

  expectFlags(pairs, ["23/24", "28/29", "50/51"], "זוגות בלתי-נבדלים");
});

/*
 * טבלת ההשוואה לא מכחישה נתון שהכרטיס עצמו מדפיס.
 *
 * ⚠️ `cardStats` בוחר תווית לפי הערך: בחשמל `allHours` נותן
 * "מתי ההנחה חלה" ו-`hoursText` נותן "שעות ההנחה" — שתי תוויות
 * לאותה עובדה. בלי זוג ב-`SAME_FACT` ההשוואה נפרשה לשתי שורות
 * עם "—" הדדי, והצהירה על מסלול עם שעות מפורשות שאין לו נתון.
 * הבדיקה מנוסחת כאינווריאנט ולא על זוג ids, כדי שהיא תתפוס גם את
 * הזוג הבא שייווצר באותה דרך.
 */
test("השוואה: אין שורה שבה שתי חבילות מציגות זו '—' וזו ערך, כשלשתיהן העובדה קיימת", () => {
  const electricity = PACKAGES.filter((p) => p.category === "electricity");
  const withAll = electricity.filter((p) => p.spec.allHours === true);
  const withText = electricity.filter((p) => p.spec.allHours !== true && p.spec.hoursText);
  assert.ok(withAll.length > 0 && withText.length > 0, "שני הסוגים קיימים בקטלוג");

  const bad = [];
  for (const a of withAll) {
    for (const b of withText) {
      const rows = compareRows([a, b]);
      // שתי החבילות נושאות עובדה על מתי ההנחה חלה, ולכן אסור
      // שתופיע שורה שמציגה לאחת מהן "—".
      const hours = rows.filter((r) => r.label === "שעות ההנחה" || r.label === "מתי ההנחה חלה");
      if (hours.length !== 1 || hours[0].values.includes("—")) {
        bad.push(`${a.id}/${b.id}: ${JSON.stringify(hours)}`);
      }
    }
  }
  assert.deepEqual(bad, [], `זוגות שבהם שעות ההנחה נפרשו או הוכחשו: ${bad.slice(0, 5).join(" | ")}`);
});

/*
 * שדה תלת-מצבי שהקטלוג יודע עליו `false` לא נראה כמו שדה חסר.
 *
 * ⚠️ `detailRows` דחפה שורה רק במצב החיובי, ולכן "אין נתב" ו-"לא
 * ידוע אם יש נתב" נראו זהים בטבלה. נתב בתשלום נפרד הוא תוספת
 * חודשית אמיתית, והדף הזה משווה מחירים.
 */
test("פרטים מלאים: `false` מוצג כערך מפורש ולא נבלע", () => {
  const TRI = [
    ["routerIncluded", "נתב"],
    ["extenderIncluded", "מגדיל טווח"],
    ["vodIncluded", "VOD"],
  ];
  const missing = [];
  for (const p of PACKAGES.filter((x) => x.category === "home")) {
    const labels = new Set(detailRows(p).map((r) => r.label));
    for (const [field, label] of TRI) {
      if (p.spec[field] === false && !labels.has(label)) missing.push(`${p.id}.${field}`);
    }
  }
  assert.deepEqual(missing, [], `שדות שליליים שנבלעו: ${missing.join(", ")}`);
});

/*
 * אחוז הנחה 0 אינו מסלול הנחה.
 *
 * ⚠️ `isListable` דרש `price > 0` בענף החודשי אבל רק "מספר סופי" בענף
 * החשמל, ולכן `discountPercent: 0` עבר את השער ועלה לדף כמסלול אמיתי
 * עם הכותרת "0% הנחה". גרוע מזה: `afterPrice` ו-`byPrice` מדרגות חשמל
 * כ-`-discountPercent`, ולכן 0% (או אחוז שלילי, שגם הוא עבר) מדורג
 * כ**זול ביותר** בקטגוריה — ראש `highlights` ו-`cheapest`. הקטלוג של
 * היום נקי, וזה שער לרענון הבא.
 */
test("חשמל: אחוז הנחה 0 או שלילי אינו חבילה שמוצגת", () => {
  const elec = PACKAGES.find((p) => p.category === "electricity" && isListable(p));
  assert.ok(elec, "לא נמצאה חבילת חשמל שמוצגת");
  for (const discountPercent of [0, -0, -5, -0.1]) {
    assert.equal(
      isListable({ ...elec, discountPercent }),
      false,
      `${discountPercent}% עבר את השער`,
    );
  }
  // ואחוז אמיתי ממשיך לעבור, כולל שבר.
  for (const discountPercent of [0.5, 7, 100]) {
    assert.equal(isListable({ ...elec, discountPercent }), true, `${discountPercent}% נפסל`);
  }
  // שני הענפים אומרים את אותו הדבר על אפס.
  const monthly = PACKAGES.find((p) => p.category === "cellular" && isListable(p));
  assert.equal(isListable({ ...monthly, price: 0 }), false);
  assert.equal(isListable({ ...elec, discountPercent: 0 }), false);
  // והקטלוג של היום אינו מאבד אף רשומה בגלל השער הזה.
  const zeros = PACKAGES.filter(
    (p) => p.category === "electricity" && typeof p.discountPercent === "number" && p.discountPercent <= 0,
  ).map((p) => p.id);
  assert.deepEqual(zeros, [], `רשומות חשמל עם אחוז הנחה שאינו חיובי: ${zeros.join(", ")}`);
});

/*
 * `providers` סופרת **את המערך שנמסר לה**, ולא את רשימת הספקים של הקטלוג.
 *
 * ⚠️ הפונקציה קיבלה חבילות, ספרה מהן — ואז הרכיבה את הרשימה
 * מ-`catalog.providers`. ספק שיש לו חבילה במערך שנמסר אך אינו רשום שם
 * נעלם מהרצועה בשקט. היום 12 מתוך 12 מופיעים בשני המקומות ולכן הבאג
 * רדום, אבל `providers` היא המספר שהדף מצהיר עליו ("אנחנו עובדים עם N
 * חברות"), ורענון שיוסיף ספק חדש לחבילות בלי להוסיף אותו ל-`providers`
 * של הקטלוג היה מוריד את המספר במקום להעלות אותו.
 */
test("ספקים: הרשימה נבנית מהחבילות שנמסרו, גם כשהספק חסר בקטלוג", () => {
  // מערך ריק → רצועה ריקה (הארגומנט נשלט).
  assert.equal(providers([]).length, 0);

  // תת-קבוצה של ספק אחד → רק הוא, עם המונה שלו.
  const slug = PACKAGES.find(isListable).provider.slug;
  const subset = PACKAGES.filter((p) => p.provider.slug === slug);
  const only = providers(subset);
  assert.deepEqual(only.map((p) => p.slug), [slug]);
  assert.equal(only[0].count, subset.filter(isListable).length);

  // ספק שאינו ב-`catalog.providers` — הראיה שהארגומנט אכן נשלט.
  const known = new Set(catalog.providers.map((p) => p.slug));
  assert.ok(!known.has("ghost-isp"));
  const tpl = PACKAGES.find((p) => p.category === "cellular" && isListable(p));
  const ghost = {
    ...tpl,
    id: "test-ghost",
    provider: { ...tpl.provider, slug: "ghost-isp", name: "ספק רפאים", logo: "" },
  };
  const withGhost = providers([...PACKAGES, ghost]);
  const row = withGhost.find((p) => p.slug === "ghost-isp");
  assert.ok(row, "ספק שיש לו חבילה נעלם מהרצועה");
  assert.equal(row.count, 1);
  assert.equal(row.name, "ספק רפאים");
  assert.deepEqual(row.categories, ["cellular"]);

  // והסדר נשמר: מיון לפי מונה יורד, והספקים המוכרים ללא שינוי.
  const base = providers(PACKAGES);
  assert.deepEqual(
    withGhost.filter((p) => p.slug !== "ghost-isp").map((p) => `${p.slug}:${p.count}`),
    base.map((p) => `${p.slug}:${p.count}`),
  );
  for (let i = 1; i < base.length; i += 1) assert.ok(base[i - 1].count >= base[i].count);
  // כל ספק ברצועה הוא ספק שיש מאחוריו חבילה שמוצגת.
  const shownSlugs = new Set(PACKAGES.filter(isListable).map((p) => p.provider.slug));
  for (const p of base) assert.ok(shownSlugs.has(p.slug), `${p.slug} ברצועה בלי חבילה`);
  assert.equal(base.length, shownSlugs.size);
});

/* ── שערי הדירוג: מחיר-אחרי-הטבה ───────────────────────────────────────
 *
 * ⚠️ `isListable` שומר על `price` ועל `discountPercent` — שני השדות
 * שהוא מדרג לפיהם — ו**לא** על `priceAfterPromo`, שהוא השדה שהמיון
 * "מחיר אחרי ההטבה: מהזול ליקר" ממש מדרג לפיו. `0` הוא בדיוק הצורה
 * שהמחלץ מייצר כשהוא לא קרא מספר (ids 18/22 מוכיחים את זה על `price`
 * באותו קובץ), ולכן זה שער לרענון הבא ולא תרגיל תיאורטי.
 */
test("קטלוג: מחיר-אחרי-הטבה פגום אינו מדורג כזול ביותר", () => {
  const tpl = PACKAGES.find(
    (p) => p.category === "cellular" && isListable(p) && typeof p.priceAfterPromo === "number",
  );
  assert.ok(tpl, "לא נמצאה חבילת סלולר עם מחיר אחרי ההטבה — עדכן את הבדיקה");

  // המספר האמיתי ממשיך לדרג, וזו ההתנהגות שאין לשבור.
  assert.equal(hasKnownAfterPrice(tpl), true);
  assert.equal(afterPrice(tpl), tpl.priceAfterPromo);

  for (const priceAfterPromo of [0, -0, -5, "59.9", NaN, "0"]) {
    const broken = { ...tpl, priceAfterPromo };
    assert.equal(
      hasKnownAfterPrice(broken),
      false,
      `priceAfterPromo=${String(priceAfterPromo)} נחשב מחיר ידוע`,
    );
    /*
     * ⚠️ נופל ל-`price` ולא ל-`0`/`NaN`/מחרוזת. לפני התיקון
     * `afterPrice` החזירה את הערך הפגום עצמו: `0` מיקם את החבילה
     * **בראש** המיון "מהזול ליקר", ומחרוזת יצאה מפונקציה שמוצהרת
     * `number` והמשיכה לחישובים.
     */
    assert.equal(afterPrice(broken), tpl.price, `priceAfterPromo=${String(priceAfterPromo)}`);
    assert.equal(typeof afterPrice(broken), "number");
  }

  // והקטלוג של היום נקי: אין רשומה שמצהירה מחיר-אחרי-הטבה שאינו מספר חיובי.
  expectFlags(
    PACKAGES.filter(
      (p) =>
        isListable(p) &&
        p.priceAfterPromo != null &&
        !(typeof p.priceAfterPromo === "number" && Number.isFinite(p.priceAfterPromo) && p.priceAfterPromo > 0),
    ).map((p) => p.id),
    [],
    "רשומות עם priceAfterPromo שאינו מספר חיובי",
  );
});

/*
 * ⚠️ `afterPrice` ו-`byPrice` מדרגות את אותם שדות, ושתי ברירות מחדל
 * הפוכות לאותו שדה פגום הן מלכודת: אחת ממקמת את הרשומה בראש העמוד
 * בזמן שהשנייה שולחת אותה לסוף. שלוש רשומות החוב הידוע הן המקרה
 * האמיתי שבו זה נבדק.
 */
test("קטלוג: שני שערי הדירוג שולחים רשומה פגומה לאותו קצה", () => {
  for (const id of KNOWN_UNLISTABLE) {
    const p = PACKAGES.find((x) => x.id === id);
    assert.ok(p, `${id} נעלם מהקטלוג — עדכן את KNOWN_UNLISTABLE`);
    assert.equal(afterPrice(p), Infinity, `${id}: afterPrice אינו שולח לסוף`);

    const healthy = PACKAGES.find((x) => x.category === p.category && isListable(x));
    assert.ok(byPrice(p, healthy) > 0, `${id}: byPrice מדרג אותו כזול מחבילה תקינה`);
    assert.ok(afterPrice(p) > afterPrice(healthy), `${id}: afterPrice מדרג אותו כזול`);
  }

  // ואותו שער גם על חשמל עם אחוז הנחה אפס או שלילי.
  const elec = PACKAGES.find((p) => p.category === "electricity" && isListable(p));
  for (const discountPercent of [0, -0, -5, "20"]) {
    const broken = { ...elec, discountPercent };
    assert.equal(afterPrice(broken), Infinity, `${String(discountPercent)}%`);
    assert.ok(byPrice(broken, elec) > 0, `${String(discountPercent)}% דורג כהנחה גדולה`);
  }
});

/*
 * ⚠️ "נתון האמון" של הדף — כמה חבילות מגלות מה יקרה אחרי ההטבה — אינו
 * יכול להיות מנופח על ידי רשומות שלא גילו כלום. `priceAfterPromo: 0`
 * הוא שדה שלא נקרא, לא הצהרה.
 */
test("קטלוג: מונה ההצהרות על עליית מחיר אינו סופר שדה שלא נקרא", () => {
  const base = disclosedRiseCount(PACKAGES);

  const silent = PACKAGES.find(
    (p) => p.category === "cellular" && isListable(p) && p.priceAfterPromo == null && p.priceAfterPromoNote == null,
  );
  assert.ok(silent, "לא נמצאה חבילה שאינה מצהירה כלום — עדכן את הבדיקה");
  assert.equal(disclosedRiseCount([...PACKAGES, { ...silent, id: "test-zero", priceAfterPromo: 0 }]), base);
  assert.equal(disclosedRiseCount([...PACKAGES, { ...silent, id: "test-str", priceAfterPromo: "44.9" }]), base);

  // ומספר אמיתי כן נספר — אחרת השער הזה מוריד את המונה לאפס בשקט.
  assert.equal(
    disclosedRiseCount([...PACKAGES, { ...silent, id: "test-real", priceAfterPromo: 44.9 }]),
    base + 1,
  );
});

/* ── קטגוריית הליד שנרשמת מהכרטיס ──────────────────────────────────────
 *
 * ⚠️ `crmCategory` היא מה שנכתב בעמודת הקטגוריה של כל ליד מהדף, והערך
 * נשלח מהדפדפן בשדה מוסתר. `actions.ts` מאמת אותו מול `LANDING_CATEGORIES`
 * ומחזיר "נא לבחור מה מעניין אותך" על כל מה שאינו שם — כלומר קטגוריה
 * שהפונקציה תחזיר ואינה ברשימה הופכת את הכרטיס שלה לטופס שלא ניתן
 * לשלוח, בלי שום שגיאה בקוד.
 */
test("קטגוריית ליד: כל חבילה בקטלוג מגיעה לקטגוריה שהשרת מקבל", async () => {
  const { crmCategory, LANDING_CATEGORIES } = await import("../src/app/lp/config.ts");
  const allowed = new Set(LANDING_CATEGORIES.map((c) => c.key));
  const rejected = PACKAGES.filter(isListable)
    .filter((p) => !allowed.has(crmCategory(p)))
    .map((p) => `${p.id}:${crmCategory(p)}`);

  assert.deepEqual(rejected, [], `קטגוריות שהשרת ידחה: ${rejected.join(", ")}`);
});

test("קטגוריית ליד: קו טלפון ביתי אינו נרשם כאינטרנט", async () => {
  const { crmCategory } = await import("../src/app/lp/config.ts");
  /*
   * ⚠️ זה הבאג. id 83 ("בזק טלפון - מדברים 50 דקות") הוא `hasPhone`
   * בלבד — לא אינטרנט ולא טלוויזיה — ונפל לברירת המחדל "internet":
   * הנציג שמסנן לפי אינטרנט התקשר לאדם שביקש קו טלפון, והליד נספר
   * בעלויות של אינטרנט.
   */
  const phoneOnly = PACKAGES.filter(isListable).filter(
    (p) => p.category === "home" && !p.spec.hasInternet && !p.spec.hasTv,
  );
  expectFlags(phoneOnly.map((p) => p.id), ["83"], "חבילות בית בלי אינטרנט ובלי טלוויזיה");
  for (const p of phoneOnly) {
    assert.equal(crmCategory(p), "general", `${p.id} (${p.name}) נשלח כ-${crmCategory(p)}`);
  }
});

test("קטגוריית ליד: חבילת טלוויזיה בלי אינטרנט אינה נרשמת כאינטרנט", async () => {
  const { crmCategory } = await import("../src/app/lp/config.ts");
  /*
   * ⚠️ התנאי היה `hasTv && hasInternet` — נכתב בשביל סטינג, והשאיר
   * פתוח את הכיוון ההפוך. שלוש חבילות הטלוויזיה של היום נתפסות על
   * `type: "TV"`, ולכן זה שער לרענון הבא: אותה חבילה בדיוק עם `type`
   * "סיבים" ובלי מילה מזהה בשם נרשמה כ"אינטרנט".
   */
  const tvOnly = PACKAGES.filter(isListable).filter(
    (p) => p.category === "home" && p.spec.hasTv && !p.spec.hasInternet,
  );
  assert.ok(tvOnly.length > 0, "אין חבילת טלוויזיה בלבד — עדכן את הבדיקה");
  for (const p of tvOnly) {
    assert.equal(crmCategory(p), "tv");
    // והראיה שזה ה-`spec` ולא המילה: גם בלי `type` ובלי שם מזהה.
    assert.equal(crmCategory({ ...p, type: "סיבים", name: "חבילה", rawName: "חבילה" }), "tv");
  }
});

/*
 * ⚠️ `byPrice` הוא השער ששולח רשומה בלי מחיר שמיש לסוף. כששתי רשומות
 * כאלה נפגשות שתיהן מקבלות `Infinity`, וחיסור ביניהן החזיר `NaN` —
 * קומפרטור שמחזיר NaN נותן סדר שתלוי בסדר הקלט.
 */
test("קטלוג: `byPrice` הוא סדר מלא גם על שתי רשומות שאין להן מחיר", () => {
  const broken = PACKAGES.filter((p) => !isListable(p) && p.category !== "electricity");
  assert.ok(broken.length >= 2, "אין שתי רשומות בלי מחיר לבדוק בהן");
  const [a, b] = broken;
  assert.equal(byPrice(a, b), 0, `byPrice החזיר ${byPrice(a, b)}`);
  assert.equal(byPrice(b, a), 0);
  // שתיהן נשלחות לסוף, ולא נבלעות אל תוך המיון בגלל השוואה לא מוגדרת.
  const healthy = PACKAGES.find((p) => isListable(p) && p.category !== "electricity");
  for (const order of [[a, b, healthy], [healthy, a, b], [b, healthy, a]]) {
    assert.equal(order.slice().sort(byPrice)[0].id, healthy.id);
  }
});

/*
 * ⚠️ עלות התקנה שהרשומה מתנה בסוג הבית. `installationCost === 0`
 * תורגם ל-"ללא עלות" כעובדה גורפת על 15 רשומות שהפרוזה שלהן אומרת
 * "בית פרטי 499שח" / "125 ש"ח לבית פרטי" — הפער הכספי הגדול ביותר
 * שכרטיס בדף הזה יכול להסתיר.
 */
test("תצוגה: עלות התקנה מותנית אומרת על מה היא חלה", () => {
  const conditional = [];
  for (const p of PACKAGES.filter((x) => x.category === "home" && isListable(x))) {
    if (typeof p.spec.installationCost !== "number") continue;
    const prose = [logicName(p), p.description, p.benefits].filter(Boolean).join(" ");
    if (!/התקנ/.test(prose) || !/בית\s*פרטי/.test(prose)) continue;
    conditional.push(p.id);

    // האריח מחזיק מספר אחד, ולכן עלות מותנית אינה מקבלת אריח כלל.
    assert.equal(
      cardStats(p).find((t) => t.caption === "התקנה"),
      undefined,
      `${p.id}: אריח התקנה על עלות מותנית`,
    );

    const row = detailRows(p).find((r) => r.label === "עלות התקנה");
    assert.ok(row, `${p.id}: אין שורת עלות התקנה`);
    /*
     * ⚠️ גם "סיב": ids 158, 104 אומרות "התקנה ללא עלות בבניין / בית פרטי
     * **במידה ואין סיב מותקן** עלות התקנה 499שח", כלומר התנאי אינו צורת
     * המגורים אלא קיום סיב — והוא חל על שתיהן. השורה אומרת עליהן "ללא
     * עלות כשיש סיב מותקן · ₪499 כשאין", וזו בדיוק האמירה שהבדיקה הזו
     * דורשת: על מה המחיר חל.
     */
    assert.ok(
      /בבניין|בית פרטי|סיב/.test(row.value),
      `${p.id}: "${row.value}" אינו אומר על מה המחיר חל`,
    );
    assert.notEqual(row.value, "ללא עלות", `${p.id}: "ללא עלות" כעובדה גורפת`);
  }
  // 21 מתוך 33 החבילות הביתיות — אם רענון מוריד את המספר לאפס, הבדיקה
  // שלמעלה נשארת ריקה מתוכן והשער הזה מתריע על כך.
  assert.ok(conditional.length >= 15, `רשומות מותנות: ${conditional.length}`);
});

/*
 * ⚠️ דקות לחו״ל היו השדה היחיד שנשאר בלי שער ה-"עד": id 110 אומר
 * "עד 100 דקות שיחה מישראל ל-27 יעדים בחו\"ל" והאריח הדפיס "100".
 */
test("תצוגה: גם דקות לחו״ל עוברות את שער ה-\"עד\"", () => {
  const capped = [];
  for (const p of PACKAGES.filter((x) => x.category === "cellular" && isListable(x))) {
    if (typeof p.spec.intlMinutes !== "number") continue;
    const prose = [logicName(p), p.description, p.benefits].filter(Boolean).join(" ");
    // ⚠️ מחרוזת רגילה ולא תבנית: בתוך תבנית־מחרוזת `\s` הוא פשוט האות s.
    const re = new RegExp("(?<![א-ת])עד[ ]*" + p.spec.intlMinutes + "(?![0-9,])");
    if (!re.test(prose)) continue;
    capped.push(p.id);
    const shown = [
      ...cardStats(p).filter((t) => t.caption.startsWith("דק") && t.caption.includes("חו")),
      ...detailRows(p).filter((r) => r.label.includes("חו")),
    ];
    assert.ok(shown.length > 0, `${p.id}: הנתון לא מוצג בשום מקום`);
    for (const x of shown) {
      assert.ok((x.value ?? "").startsWith("עד "), `${p.id}: "${x.value}" בלי "עד"`);
    }
  }
  assert.ok(capped.length >= 5, `רשומות עם תקרה: ${capped.length}`);
});

/*
 * ⚠️ `allHours: false` אינו "שעות חלקיות" כשהרשומה לא אמרה דבר על
 * שעות. חמש רשומות נושאות `hoursText: null` ונענשו קבוצה שלמה, ולכן
 * תפריט "הנחה: על כל החשבון תחילה" החזיר 6% מעל 20% בלי שאריח השעות
 * של אף אחת מהן מסביר למה.
 */
test("קטלוג: מסלול שלא הצהיר על שעות אינו נענש בדירוג", () => {
  const electric = PACKAGES.filter((p) => p.category === "electricity" && isListable(p));
  const silent = electric.filter((p) => !p.spec.allHours && p.spec.hoursText == null);
  assert.ok(silent.length >= 5, `רשומות ששותקות על שעות: ${silent.length}`);
  for (const p of silent) {
    // אותו דירוג בדיוק כמו מסלול "כל השעות" באותו אחוז.
    assert.ok(electricityRank(p) < 0, `${p.id}: דירוג ${electricityRank(p)}`);
    // והכרטיס שלהן ממילא אינו מדפיס אריח שעות שיסביר הורדה.
    assert.equal(
      cardStats(p).find((t) => t.caption === "שעות ההנחה"),
      undefined,
      `${p.id}: אריח שעות על רשומה ששותקת`,
    );
  }
  // בתוך קבוצת "ההנחה חלה על כל החשבון" הסדר מונוטוני לפי האחוז.
  const whole = electric
    .filter((p) => electricityRank(p) < 0)
    .slice()
    .sort(byPrice)
    .map((p) => p.discountPercent);
  for (let i = 1; i < whole.length; i++) {
    assert.ok(whole[i] <= whole[i - 1], `סדר לא מונוטוני: ${whole.join(", ")}`);
  }
});

/*
 * ⚠️ יחידה אחת לכל הדף, ולא לכל חבילה. שתי חבילות עם אותה מהירות
 * הורדה הודפסו כ-"1Gb" ו-"1,000/100Mb" בשתי שורות צמודות.
 */
test("תצוגה: כל מהירויות הבית מוצגות באותה יחידה", () => {
  const units = new Set();
  for (const p of PACKAGES.filter((x) => x.category === "home" && isListable(x))) {
    const label = speedLabel(p, p.spec);
    // ⚠️ `Gbps`/`Mbps` — היחידה נושאת את "לשנייה" מאז `speedLabel`.
    if (label) units.add(label.endsWith("Gbps") ? "Gbps" : "Mbps");
  }
  assert.ok(units.size <= 1, `שתי יחידות באותו דף: ${[...units].join(", ")}`);
  assert.equal(
    speedOf({ downloadMbps: 1000, uploadMbps: null }),
    `${speedOf({ downloadMbps: 1000, uploadMbps: 100 }).split("/")[0]}Mbps`,
  );
});

/*
 * ⚠️ תווית שמבטיחה זוג מודפסת רק כשהזוג נמסר. על ids 3/81/92/104
 * היא ישבה על מספר אחד, והשורה הפכה לשכפול מדויק של האריח שמעליה.
 */
test("תצוגה: תווית 'הורדה/העלאה' מופיעה רק כששתי המהירויות נמסרו", () => {
  for (const p of PACKAGES.filter((x) => x.category === "home" && isListable(x))) {
    const row = detailRows(p).find((r) => r.label === "מהירות (הורדה/העלאה)");
    if (!row) continue;
    assert.ok(p.spec.uploadMbps != null, `${p.id}: תווית זוג על ערך בודד`);
    assert.ok(row.value.includes("/"), `${p.id}: ${row.value}`);
  }
});

/*
 * ⚠️ הנחה מדורגת אינה מוצגת כשיעור קבוע. ראה `discountIsCapped`.
 * הרשימה מקובעת כדי שרענון שמוסיף "עד N%" לרשומה נוספת ייראה כאן.
 */
test("חשמל: 'עד N%' מזוהה בדיוק ברשומות שמצהירות תקרה", () => {
  const capped = PACKAGES.filter(
    (p) => p.category === "electricity" && isListable(p) && discountIsCapped(p),
  ).map((p) => p.id);
  expectFlags(capped, ["135", "142"], "רשומות שההנחה בהן היא תקרה");
});

/*
 * ⚠️ הכותרת על הכרטיס מול מה שהכרטיס מדפיס מתחתיה — שני פגמי נתונים
 * מקובעים: id 140 (`תעוז 7%` מול 6%) ו-id 159 (`סיבים 250/2000` מול
 * אריח `2,000/250Mb`, הסדר ההפוך מ-7 החבילות האחרות שכותבות זוג בשם).
 */
test("תצוגה: הכותרת על הכרטיס אינה סותרת את מה שהכרטיס מדפיס", () => {
  const pct = PACKAGES.filter((p) => p.category === "electricity" && isListable(p))
    .filter((p) => {
      const m = /(\d+(?:\.\d+)?)\s*%/.exec(p.name);
      return m && Number(m[1]) !== p.discountPercent;
    })
    .map((p) => p.id);
  expectFlags(pct, ["140"], "אחוז בשם סותר את discountPercent");

  const spd = PACKAGES.filter((p) => p.category === "home" && isListable(p))
    .filter((p) => {
      const m = /(\d{2,5})\s*\/\s*(\d{1,4})/.exec(p.name);
      return m && !(Number(m[1]) === p.spec.downloadMbps && Number(m[2]) === p.spec.uploadMbps);
    })
    .map((p) => p.id);
  expectFlags(spd, ["159"], "סדר המהירויות בשם הפוך מה-spec");
});

/*
 * ── ההסתייגות שהרשומה מסרה על המספר הגדול שבכרטיס ──────────────────
 *
 * ⚠️ אחוז הנחה של מסלול חשמל אינו הנחה על החשבון. 10 מתוך 19
 * המסלולים כותבים במפורש שההנחה חלה על **רכיב** אחד בתוך החשבון
 * ("ההנחה היא על רכיב התשלום המשתנה לקוטש בלבד... בנוסף לתעריף
 * המשתנה הלקוח יישא בתשלומים החודשיים הקבועים"), והכרטיס הדפיס
 * "20% הנחה" בגודל 3xl בלי אות אחת מההסתייגות. אלה בדיוק המסלולים
 * שהדירוג מעלה לראש הקטגוריה (20%, 18%, 15%).
 *
 * הרשימה היא חוב ידוע בשני הכיוונים: רשומה חדשה שמצהירה על רכיב
 * תיתפס, ורשומה שתפסיק להצהיר תוריד את עצמה מהרשימה.
 */
test("תצוגה: הנחה שחלה על רכיב בחשבון אומרת זאת על הכרטיס", () => {
  const scoped = PACKAGES.filter((p) => p.category === "electricity" && isListable(p))
    .filter((p) => discountScope(p) != null)
    .map((p) => `${p.id}:${discountScope(p)}`);
  expectFlags(
    scoped,
    [
      "134:רכיב התשלום המשתנה",
      "135:רכיב התשלום המשתנה",
      "136:רכיב התשלום המשתנה",
      "137:רכיב התשלום המשתנה",
      "140:רכיב הייצור",
      "142:רכיב הצריכה",
      "146:רכיב התשלום המשתנה",
      "147:רכיב התשלום המשתנה",
      "149:רכיב התשלום המשתנה",
      "150:רכיב התשלום המשתנה",
    ],
    "מסלולי חשמל שההנחה בהם חלה על רכיב ולא על החשבון",
  );

  // ההסתייגות מגיעה לכרטיס, ומצטטת את נוסח הרשומה ולא ניסוח משלנו.
  const night = PACKAGES.find((p) => p.id === "150");
  assert.deepEqual(priceNote(night), {
    label: "מה ההנחה כוללת",
    value: "הנחה על רכיב התשלום המשתנה בחשבון בלבד",
  });

  // ומסלול שלא הצהיר על רכיב אינו מקבל הסתייגות מומצאת.
  assert.equal(priceNote(PACKAGES.find((p) => p.id === "151")), null);
});

/*
 * ⚠️ מחיר שהרשומה מצהירה עליו כ**רצפה** אינו מחיר אחיד — המקבילה של
 * `proseCapsAt` בכיוון ההפוך, על השדה היחיד שהכרטיס מדפיס בגודל 3xl.
 * id 85 אומר "לאחר מכן **מ-100 ₪ לחודש**" ו-`price` שלו 100, כלומר
 * ההערה שעל אותו כרטיס מצטטת "מ-100 ₪" בזמן שהכותרת מעליה הכריזה
 * "₪100 לחודש" כעובדה.
 */
test("תצוגה: מחיר שהרשומה מסרה כרצפה אינו מוצג כמחיר אחיד", () => {
  const floors = PACKAGES.filter((p) => p.category !== "electricity" && isListable(p))
    .filter((p) => priceNote(p)?.value === "המחיר הוא מחיר התחלתי ולא מחיר אחיד")
    .map((p) => p.id);
  expectFlags(floors, ["85"], "רשומות שהמחיר שלהן הוא רצפה");

  /*
   * ⚠️ "מ" שאחרי אות עברית אינה רצפה: שלוש רשומות ביתיות כותבות
   * "**מ**חודש 4 109ש"ח" (ids 73, 153, 159), וקריאה שלהן כרצפה הייתה
   * מדביקה הסתייגות לכל חבילה שהמחיר שלה הוא המחיר שאחרי ההטבה.
   */
  for (const id of ["73", "153", "159"]) {
    assert.equal(priceNote(PACKAGES.find((p) => p.id === id)), null, `${id}: "מחודש" אינו רצפה`);
  }
});

/*
 * ⚠️ אותה הסתייגות גם בטבלה. זו הפעם הרביעית שבה שער חובר לכרטיס
 * בלבד (ראה `discountIsCapped` ב-168f0e6): `CompareTray` מדפיס את
 * שורת המחיר בעצמו, ולכן ₪35 של id 110 הופיעו בטבלה מול ₪60 של
 * id 50 בלי מילה על "לרוכשים 2 מנויים ויותר" — דווקא במסך שכל
 * תפקידו להשוות מחירים.
 */
test("השוואה: ההסתייגות על המחיר אינה נמחקת בטבלה", () => {
  const conditioned = PACKAGES.find((p) => p.id === "110");
  const plain = PACKAGES.find((p) => p.id === "50");
  const rows = compareRows([conditioned, plain]);
  assert.deepEqual(rows[0], {
    label: "תנאי המחיר",
    values: ["המחיר מותנה בכמות המנויים בחבילה", "—"],
  });

  // וגם בהשוואת חשמל, שבה המספר המושווה הוא אחוז ההנחה.
  const elecRows = compareRows([
    PACKAGES.find((p) => p.id === "150"),
    PACKAGES.find((p) => p.id === "151"),
  ]);
  assert.deepEqual(elecRows[0], {
    label: "מה ההנחה כוללת",
    values: ["הנחה על רכיב התשלום המשתנה בחשבון בלבד", "—"],
  });
});

/*
 * ⚠️ אותה הגדרה של "מספר שמותר להדפיס" גם בכותרת הכרטיס. `price: 0`
 * (ids 18, 22) ו-`discountPercent: null` (id 144) קיימים בקטלוג
 * **היום**, ושניהם נעצרים ב-`isListable` בלבד — שער אחד, שאינו על
 * המסלול שמרנדר כרטיס.
 */
test("תצוגה: ערך שאינו מספר אינו נהפך לכותרת 'חינם' או 'null%'", () => {
  // שלושת הערכים האלה קיימים בקטלוג של היום.
  for (const id of ["18", "22"]) {
    const p = PACKAGES.find((x) => x.id === id);
    assert.equal(p.price, 0, `${id}: price 0`);
    assert.equal(headlineValue(p), "—", `${id}: "₪0 לחודש" הוא הבטחת חינם`);
  }
  const noPct = PACKAGES.find((p) => p.id === "144");
  assert.equal(noPct.discountPercent, null);
  assert.equal(headlineValue(noPct), "—", "144: 'null% הנחה'");

  // ומחיר תקין ממשיך להיות מודפס, כולל אגורה.
  assert.equal(headlineValue(PACKAGES.find((p) => p.id === "85")), "₪100");
  assert.equal(headlineValue(PACKAGES.find((p) => p.id === "129")), "₪39");
  assert.equal(headlineValue(PACKAGES.find((p) => p.id === "150")), "20%");

  // ומחרוזת שנשאבה כמחיר אינה עוברת (אין רשומה כזו היום — שער לרענון).
  assert.equal(isMoney("39.9"), false);
  assert.equal(isMoney(-1), false);
  assert.equal(isMoney(39.9), true);
});

/*
 * ── עליית המחיר אחרי ההטבה: שער אחד לשלושה מקומות ──────────────────
 *
 * ⚠️ שלושה מקומות בדף מדפיסים את `priceAfterPromo`, ושניים מהם גידרו
 * אותו ב-`isMoney`: `PackageCard` (`> 0`) ו-`CompareTray`
 * (`afterPriceKnown` המקומי). פס המחיר בהירו — ההצהרה הרמה ביותר בדף,
 * והיחידה שהפסקה שמעליה מבטיחה במפורש ("ומציגים גם את המחיר שאחרי
 * תקופת המבצע") — שאל `!= null` בלבד. זו הפעם החמישית שבה שער מוחל על
 * הכרטיס ולא על שאר הצרכנים (ראה `discountIsCapped`, `priceNote`),
 * ולכן השער עבר ל-`promoRise` ב-`format.ts`.
 */
test("תצוגה: עליית מחיר פגומה אינה נקראת כמחיר, וההערה שהרשומה מסרה אינה נבלעת", async () => {
  const { heroRiseLine, promoRise } = await import("../src/app/lp/catalog/format.ts");

  // מספר אמיתי ממשיך להיות מודפס — זו ההתנהגות שאין לשבור.
  const real = PACKAGES.find((p) => p.id === "91");
  assert.equal(real.priceAfterPromo, 57.9);
  assert.deepEqual(promoRise(real), { kind: "amount", amount: 57.9 });
  assert.equal(heroRiseLine(real), "ואחרי ההטבה ₪57.9");

/*
   * והצהרה מילולית בלבד (11 רשומות בקטלוג) נאמרת כמו שהיא.
   *
   * ⚠️ התווית אינה מקובעת כאן יותר, והנוסח הוא מה שמקובע: id 23
   * פותחת במחיר **המבצע** ("25 ש"ח ... לאחר מכן 59 ₪" כש-`price` 25),
   * ולכן מסבב 39 היא מצוטטת תחת "נוסח המבצע:" ולא מיוחסת תחת "בתום
   * ההטבה:" — הצהרה שהמחיר יורד. השער עצמו נבדק ב-`lpPromoNote39`;
   * מה שהבדיקה הזו שומרת הוא שההערה שהרשומה מסרה **אינה נבלעת**.
   */
  const spoken = PACKAGES.find((p) => p.id === "23");
  assert.equal(spoken.priceAfterPromo, null);
  assert.equal(promoRise(spoken).kind, "note");
  assert.ok(heroRiseLine(spoken).includes(spoken.priceAfterPromoNote));
  assert.match(heroRiseLine(spoken), /^(בתום ההטבה|נוסח המבצע): /);

  /*
   * ⚠️ הלב: `0` הוא הצורה שהמחלץ כותב כשלא קרא מספר (ids 18, 22
   * מוכיחים את זה על `price` באותו קובץ). רשומה כזו שנושאת **גם** הערה
   * מילולית הדפיסה בהירו "ואחרי ההטבה ₪0" — הבטחה שהחבילה נעשית חינם
   * בתום המבצע — ובאותה נשימה בלעה את ההערה שהרשומה כן מסרה, בזמן
   * שהכרטיס שמתחת, על אותה חבילה, אמר את ההערה הנכונה.
   */
  for (const broken of [0, -0, -5, "59.9", NaN]) {
    const pkg = { ...real, priceAfterPromo: broken, priceAfterPromoNote: 'לאחר שנה 59 ש"ח' };
    assert.deepEqual(
      promoRise(pkg),
      { kind: "note", note: 'לאחר שנה 59 ש"ח' },
      `priceAfterPromo=${String(broken)} נקרא כמחיר`,
    );
    assert.equal(heroRiseLine(pkg), 'בתום ההטבה: לאחר שנה 59 ש"ח');
  }

  /*
   * ובלי הערה — לא נאמר מספר, ולא "₪0". id 91 כן מצהירה בתיאור על
   * תקופת מבצע ("לאחר שנה משתנה ל 5G ב 57.9"), ולכן היא נופלת לענף
   * `period`: אמירה שיש תקופה, בלי מספר. ראה `PromoRise` ב-`format.ts`.
   */
  const silentField = { ...real, priceAfterPromo: 0, priceAfterPromoNote: null };
  assert.deepEqual(promoRise(silentField), { kind: "period" });
  assert.equal(heroRiseLine(silentField), PROMO_PERIOD_TEXT);

  // ורשומה ששתקה גם בטקסט אינה מקבלת שום שורה.
  const trulySilent = {
    ...real,
    name: "בלי הצהרה",
    description: "100GB",
    benefits: null,
    priceAfterPromo: 0,
    priceAfterPromoNote: null,
  };
  assert.equal(promoRise(trulySilent), null);
  assert.equal(heroRiseLine(trulySilent), null);

  // מסלול חשמל אינו נושא מחיר חודשי שיעלה.
  const elec = PACKAGES.find((p) => p.category === "electricity" && isListable(p));
  assert.equal(promoRise(elec), null);
  assert.equal(heroRiseLine(elec), null);

  /*
   * ⚠️ והאינווריאנט מול הקטלוג האמיתי: `disclosedRiseCount` — "נתון
   * האמון של הדף" — סופרת בדיוק את החבילות שיש להן מה לומר כאן. שני
   * מונים לאותה עובדה שאינם מסכימים הם המלכודת שהקובץ הזה מגדר.
   */
  /*
   * ⚠️ נספרים שני הענפים שמוסרים **תוכן** (מספר או נוסח) ולא ענף
   * `period`, שכל אמירתו היא "יש תקופת מבצע, בדקו". `disclosedRiseCount`
   * מגודרת ב-`isMoney(priceAfterPromo) || hasRiseNote(p)` ובמכוון
   * מנותקת מ-`promoRise`; הענף השלישי נוסף כדי שהכרטיס לא ישתוק ושטבלת
   * ההשוואה לא תכריז "לא דווח שינוי" על 19 חבילות שכן דיווחו, והוא
   * אינו גילוי של מחיר.
   */
  assert.equal(
    PACKAGES.filter(isListable).filter((p) => {
      const rise = promoRise(p);
      return rise != null && rise.kind !== "period";
    }).length,
    disclosedRiseCount(PACKAGES),
  );
});

/*
 * ── הפאנל "פרטים מלאים" ────────────────────────────────────────────
 *
 * ⚠️ רינדור אמיתי ולא השוואת מחרוזות, כמו ב-`lpBrowse.test.mjs`:
 * הפגם כאן הוא ב**פלט** — בלוק שהקוד מרנדר ואין שום דרך לפתוח אותו.
 *
 * ⚠️ `src/app/lp/actions.ts` מוחלף: הוא מודול `"use server"` שמשרשר את
 * שכבת ה-DB, שבה יש `await` ברמת המודול — צורה ש-tsx אינו יכול לקמפל
 * ל-CJS, ולכן עצם ה**ייבוא** של `PackageCard` (→ `LeadForm` →
 * `../actions`) נפל. ההחלפה מצומצמת למודול הזה, והפאץ' מוחזר מיד.
 */
test("כרטיס: פאנל הפרטים נפתח גם כשכל מה שיש לרשומה הוא הטבות", async () => {
  const Module = (await import("node:module")).default;
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");

  const loadModule = Module._load;
  Module._load = function (request, parent, isMain) {
    if (/(^|[\/])actions(\.ts)?$/.test(request)) {
      return { __esModule: true, submitLandingLead: async () => ({ status: "sent" }) };
    }
    return loadModule.call(this, request, parent, isMain);
  };
  let PackageCard;
  try {
    ({ PackageCard } = await import("../src/app/lp/ui/PackageCard.tsx"));
  } finally {
    Module._load = loadModule;
  }

  const html = (pkg) => renderToStaticMarkup(React.createElement(PackageCard, { pkg, defaultOpen: true }));

  /*
   * ⚠️ id 100 היא הצורה הזו בקטלוג של היום: `detailRows` ריק **וגם**
   * `description` ריק.
   *
   * ⚠️ 29 ו-51 היו כאן עד שסבב 51 הפך את `esim: false` לשורת פירוט
   * ("אינו נתמך", `format.ts`) במקום להשמיט אותה — שתיהן רשומות סלולר
   * ונושאות את השדה, ולכן `detailRows` שלהן אינו ריק עוד והן קיבלו
   * פאנל. המספר שהשתנה הוא הרשימה הזו בלבד: id 100 ביתית, ואין לה
   * `esim`. השער שאל רק את שני אלה, ולכן רשומה
   * כזו שתישא הטבות ברענון הבא מקבלת כרטיס בלי כפתור "פרטים מלאים" —
   * כלומר בלוק "הטבות" שהקוד מרנדר ואי אפשר להגיע אליו, ואיתו גם
   * השורה על התנאים המחייבים של הספק.
   */
  const bare = PACKAGES.filter(isListable).filter(
    (p) => detailRows(p).length === 0 && !p.description,
  );
  expectFlags(bare.map((p) => p.id), ["100"], "רשומות בלי שורות פירוט ובלי תיאור");

  for (const p of bare) {
    assert.equal(p.benefits, null, `${p.id}: כבר נושאת הטבות — הבדיקה מתארת מקרה שהתממש`);
    // בלי אף אחד מהשלושה אין פאנל, וזה נכון: אין מה להציג בו.
    assert.ok(!html(p).includes("פרטים מלאים"), `${p.id}: כפתור פאנל על כרטיס בלי תוכן`);

    const withBenefits = { ...p, benefits: "חודש ראשון חינם" };
    const out = html(withBenefits);
    assert.ok(out.includes("הטבות"), `${p.id}: בלוק ההטבות אינו ניתן לפתיחה`);
    assert.ok(out.includes("חודש ראשון חינם"), `${p.id}: נוסח ההטבה לא הודפס`);
    assert.ok(
      out.includes(withBenefits.provider.name),
      `${p.id}: השורה על התנאים המחייבים נעלמה יחד עם הפאנל`,
    );
  }

  // ורשומה שיש לה הטבות **וגם** תיאור ממשיכה להתנהג כמו קודם.
  const both = PACKAGES.filter(isListable).find((p) => p.benefits && p.description);
  assert.ok(both, "אין רשומה עם הטבות ותיאור — עדכן את הבדיקה");
  assert.ok(html(both).includes("הטבות"));
});

/* ────────────────────────────────────────────────────────────────────────────
 * חלק ג': רשומה פגומה — אף פונקציית פורמוט אינה מדפיסה "NaN" ואינה מפילה
 * את הרינדור.
 *
 * ⚠️ `shekels` כבר מדרדר עמלה פגומה לקו מפריד (הבדיקה שלמעלה), אבל זה
 * השדה היחיד שהיה מגודר. כל **מונה** בקטלוג מודפס דרך `nf.format` חשוף,
 * ושני שערים שונים נתנו לו לעבור: `== null` (שמחרוזת עוברת בו) ו-
 * `typeof === "number"` (ש-`NaN` עובר בו, כי `NaN` הוא number). בנוסף
 * שלושה שדות אינם מספרים כלל — `lineTiers` (מערך), `hoursText` ו-
 * `priceAfterPromoNote` (טקסט חופשי) — ועליהם הכשל אינו "NaN" אלא
 * **נפילה**: `.map is not a function` ו-"Objects are not valid as a React
 * child", בתוך רינדור שרת, כלומר `/lp` כולו מחזיר 500.
 */
const MALFORMED = ["1000", "600 Mb", "", NaN, Infinity, -0.5, {}, [], true, null, undefined];

const SPEC_BY_CATEGORY = {
  cellular: ["dataGb", "unlimitedData", "minutes", "sms", "intlMinutes", "simCost",
    "connectionFee", "transferFee", "esim", "lineTiers"],
  home: ["downloadMbps", "uploadMbps", "converters", "extraConverterCost", "extraExtenderCost",
    "installationCost", "routerIncluded", "extenderIncluded", "channels", "vodIncluded"],
  electricity: ["discountPercent", "allHours", "hoursText", "customerType", "commitment",
    "smartMeterRequired", "maxMonthlyBill"],
};
const TOP_LEVEL = ["price", "priceAfterPromo", "priceAfterPromoNote", "discountPercent"];

/** כל מה שהכרטיס והטבלה מדפיסים על רשומה אחת, כזוגות תווית/ערך. */
const everyPrintedValue = (p) => {
  const out = [["כותרת", headlineValue(p)], ["פס ההירו", heroRiseLine(p) ?? "—"]];
  const note = priceNote(p);
  if (note) out.push([note.label, note.value]);
  if (p.category === "cellular") out.push(["גלישה", dataLabel(p, p.spec) ?? "—"]);
  if (p.category === "home") out.push(["מהירות", speedLabel(p, p.spec) ?? "—"]);
  for (const s of cardStats(p)) out.push([s.caption, s.value]);
  for (const r of detailRows(p)) out.push([r.label, r.value]);
  // הטבלה מול עצמה: גם `compareRows` עוברת על אותם שני המקורות.
  for (const row of compareRows([p, p])) for (const v of row.values) out.push([row.label, v]);
  return out;
};

test("תצוגה: שדה spec פגום אינו מדפיס NaN ואינו מפיל את הרינדור", () => {
  for (const p of PACKAGES) {
    for (const field of [...SPEC_BY_CATEGORY[p.category], ...TOP_LEVEL]) {
      const inSpec = SPEC_BY_CATEGORY[p.category].includes(field);
      for (const value of MALFORMED) {
        const mutated = { ...p, spec: { ...p.spec } };
        const target = inSpec ? mutated.spec : mutated;
        if (value === undefined) delete target[field];
        else target[field] = value;

        const where = `${p.id} · ${field} = ${JSON.stringify(value) ?? "undefined"}`;
        let printed;
        assert.doesNotThrow(() => {
          printed = everyPrintedValue(mutated);
        }, `${where}: הפורמוט זרק — רינדור השרת של כל /lp נופל`);

        for (const [label, printedValue] of printed) {
          // ⚠️ מחרוזת ולא "משהו שנראה כמו מחרוזת": אובייקט שמגיע ל-React
          // כילד זורק, ולכן זה אותו כשל כמו זריקה — רק מאוחר יותר.
          assert.equal(
            typeof printedValue,
            "string",
            `${where}: "${label}" אינו מחרוזת (${typeof printedValue}) — React זורק על ילד כזה`,
          );
          assert.ok(
            !/NaN|Infinity|undefined|\[object/.test(printedValue),
            `${where}: "${label}" הודפס כ-"${printedValue}"`,
          );
          assert.notEqual(printedValue.trim(), "", `${where}: "${label}" הודפס כתווית בלי ערך`);
        }
      }
    }
  }
});

test("תצוגה: מדרגות קווים שאינן מערך אינן מפילות את הדף", () => {
  // ⚠️ **למחרוזת יש `length`**, ולכן `s.lineTiers?.length` נתן לה לעבור
  // אל `.map`. זו הצורה שהמחלץ מייצר כשהוא קורא את המדרגות מהשם.
  const cellular = PACKAGES.find((p) => p.category === "cellular");
  // ⚠️ הפרוזה מנוטרלת: `tierLines` קורא ממנה את הכמות שהמדרגה חלה
  // עליה ("3 קווים ומעלה"), והבדיקה הזו היא על ולידציית המערך בלבד.
  const tiersRow = (lineTiers) =>
    detailRows({
      ...cellular,
      description: "100GB",
      benefits: null,
      spec: { ...cellular.spec, lineTiers },
    }).find((r) => r.label === "מחיר לפי מספר קווים");

  assert.equal(tiersRow("3 קווים ב99"), undefined, "מחרוזת הודפסה כמדרגות");
  assert.equal(tiersRow({ lines: 2, price: 35 }), undefined, "אובייקט בודד אינו מערך מדרגות");
  assert.equal(tiersRow([]), undefined);
  // מדרגה בלי כמות שמישה נשמטת, ושורה שכל מדרגותיה נשמטו אינה נכתבת.
  assert.equal(tiersRow([{ lines: NaN, price: 35 }]), undefined, "שורה עם תווית ובלי ערך");
  assert.equal(
    tiersRow([{ lines: 1, price: 39 }, { lines: NaN, price: 35 }, { lines: 3, price: 33 }]).value,
    "קו אחד ₪39 · 3 קווים ₪33",
  );
  // ומערך תקין ממשיך להתנהג כמו קודם.
  assert.equal(tiersRow([{ lines: 2, price: 35 }]).value, "2 קווים ₪35");
});

test("תצוגה: טקסט חופשי שאינו מחרוזת אינו מגיע למסך", () => {
  /*
   * ⚠️ `hoursText` ו-`priceAfterPromoNote` מודפסים **מילה במילה**, בלי
   * `shekels` ובלי `nf.format` שידרדרו ערך פגום — ולכן ערך שאינו
   * מחרוזת אינו הופך ל-"NaN" אלא מגיע ל-React כאובייקט ומפיל את הדף.
   */
  const elec = PACKAGES.find((p) => p.category === "electricity" && p.spec.hoursText);
  assert.ok(elec, "אין מסלול חשמל עם שעות הנחה — עדכן את הבדיקה");
  for (const hoursText of [{ a: 1 }, 7, ["23:00"]]) {
    const mutated = { ...elec, spec: { ...elec.spec, hoursText } };
    assert.deepEqual(cardStats(mutated).filter((s) => s.caption === "שעות ההנחה"), []);
    assert.deepEqual(detailRows(mutated).filter((r) => r.label === "שעות ההנחה"), []);
  }
  // והנוסח האמיתי ממשיך לעלות לאריח.
  assert.equal(cardStats(elec).some((s) => s.value === elec.spec.hoursText), true);

  const monthly = PACKAGES.find((p) => p.category !== "electricity");
  for (const priceAfterPromoNote of [{ a: 1 }, 44.9, []]) {
    const mutated = { ...monthly, priceAfterPromo: null, priceAfterPromoNote };
    assert.equal(promoRise(mutated), null, `נוסח פגום (${typeof priceAfterPromoNote}) נקרא כהצהרה`);
    assert.equal(heroRiseLine(mutated), null);
  }
  assert.deepEqual(
    promoRise({ ...monthly, priceAfterPromo: null, priceAfterPromoNote: "לאחר שנה 69.9" }),
    { kind: "note", note: "לאחר שנה 69.9" },
  );
});

test("תצוגה: מהירות העלאה פגומה אינה מתחזה לזוג", () => {
  /*
   * ⚠️ `speedLabel` שאל `uploadMbps != null` בלבד, ולכן `NaN` הדפיס
   * "1,000/NaNMbps" — חצי מספר שנמסר וחצי חור. העלאה פגומה נקראת
   * כ"לא נמסרה", וכל שלושת השערים שקוראים את השדה חייבים להסכים:
   * `speedLabel`, תווית "מהירות (הורדה/העלאה)" ב-`detailRows`,
   * ובחירת התווית בטבלה (`compareRows`).
   */
  const pair = PACKAGES.find(
    (p) =>
      p.category === "home" &&
      typeof p.spec.downloadMbps === "number" &&
      typeof p.spec.uploadMbps === "number",
  );
  assert.ok(pair, "אין חבילה ביתית עם שתי מהירויות — עדכן את הבדיקה");

  for (const uploadMbps of [NaN, "100", {}]) {
    const mutated = { ...pair, spec: { ...pair.spec, uploadMbps } };
    const label = speedLabel(mutated, mutated.spec);
    assert.ok(!label.includes("/"), `העלאה פגומה הודפסה כזוג: "${label}"`);
    assert.deepEqual(
      detailRows(mutated).filter((r) => r.label === "מהירות (הורדה/העלאה)"),
      [],
      "התווית הזוגית הודפסה מעל מספר אחד",
    );
    assert.ok(
      compareRows([mutated, pair]).some((r) => r.label === "מהירות גלישה"),
      "הטבלה בחרה את התווית הזוגית על נתון שאינו זוג",
    );
  }

  // והורדה פגומה מורידה את האריח כולו, ולא מדפיסה "NaNMbps".
  for (const downloadMbps of [NaN, "1000 Mb", {}]) {
    const mutated = { ...pair, spec: { ...pair.spec, downloadMbps } };
    assert.equal(speedLabel(mutated, mutated.spec), null);
    assert.deepEqual(cardStats(mutated).filter((s) => s.caption === "מהירות גלישה"), []);
  }
});

test("תצוגה: הכרטיס אינו מצמיד 'הנחה' או 'לחודש' לקו מפריד", async () => {
  /*
   * ⚠️ `headlineCell` ב-`CompareTray` כבר אוכף את זה ("כשאין מספר אין גם
   * סיומת"), והכרטיס המשיך להרכיב את החיבור בעצמו — ולכן על **אותה**
   * רשומה הטבלה הדפיסה "—" והכרטיס "עד — הנחה". id 144
   * (`discountPercent: null`) ו-ids 18/22 (`price: 0`) הם הצורה הזו
   * בקטלוג של היום.
   */
  const Module = (await import("node:module")).default;
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");

  const loadModule = Module._load;
  Module._load = function (request, parent, isMain) {
    if (/(^|[/])actions(\.ts)?$/.test(request)) {
      return { __esModule: true, submitLandingLead: async () => ({ status: "sent" }) };
    }
    return loadModule.call(this, request, parent, isMain);
  };
  let PackageCard;
  try {
    ({ PackageCard } = await import("../src/app/lp/ui/PackageCard.tsx"));
  } finally {
    Module._load = loadModule;
  }
  const text = (pkg) =>
    renderToStaticMarkup(React.createElement(PackageCard, { pkg }))
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");

  const noHeadline = PACKAGES.filter((p) => headlineValue(p) === "—");
  expectFlags(noHeadline.map((p) => p.id), ["18", "22", "144"], "רשומות בלי כותרת שמישה");

  for (const p of noHeadline) {
    const out = text(p);
    assert.ok(!/—\s*הנחה/.test(out), `${p.id}: הכרטיס הדפיס "— הנחה"`);
    assert.ok(!/—\s*לחודש/.test(out), `${p.id}: הכרטיס הדפיס "— לחודש"`);
    assert.ok(!/עד\s*—/.test(out), `${p.id}: הכרטיס הדפיס "עד —"`);
    assert.ok(out.includes("—"), `${p.id}: המקף עצמו נעלם`);
  }

  // וכרטיס עם כותרת שמישה ממשיך לשאת את הסיומת שלו.
  const money = PACKAGES.find((p) => p.category === "cellular" && isListable(p));
  assert.match(text(money), /לחודש/);
  const discount = PACKAGES.find((p) => p.category === "electricity" && isListable(p));
  assert.match(text(discount), /הנחה/);
});

/* ── רשומה פגומה נופלת לבד ─────────────────────────────────────────────
 *
 * ⚠️ אותו עקרון שכבר מקובע ב-`savings.ts` (`hasSpec`, `tierTable`) וב-
 * `format.ts`: הקטלוג נכנס דרך `as unknown as Catalog`, אין ולידציה בזמן
 * ריצה, ולכן שדה שיישאב פעם אחת בצורה אחרת **חייב** להפיל רשומה אחת
 * בשקט ולא את רינדור השרת של `/lp` כולו. ארבעת הנתיבים כאן לא היו
 * מגודרים, וכל אחד מהם נקרא בדיוק פעם אחת בכל רינדור של הדף:
 *
 *   `displayName`     — `basePackages()`, השורה הראשונה של `page.tsx`
 *   `electricityRank` — דרך `byPrice`/`afterPrice`, כלומר כל מיון בעמוד
 *   `serviceCounts`   — השורה השנייה של `page.tsx`
 *   `providers`       — רצועת הלוגואים בהירו
 *
 * ⚠️ הבדיקות מזריקות רשומה סינתטית, כי הקטלוג של היום נקי — זה שער
 * לרענון הבא, ולכן כל בדיקה גם מקבעת שהמספרים של **היום** לא זזו.
 */

test("קטלוג: שם שאינו מחרוזת מחזיר כותרת ריקה ולא מפיל את הדף", () => {
  // הצורות שמחלץ מייצר כשהוא לא קרא שם.
  assert.equal(displayName(null), "");
  assert.equal(displayName(undefined), "");
  assert.equal(displayName(0), "");
  assert.equal(displayName({}), "");
  // והניקוי עצמו ללא שינוי.
  assert.equal(displayName("4 ב 130 *2*"), "4 ב 130");
  assert.equal(displayName("*IBC*"), "(IBC)");

  // ומקצה לקצה: רשומה בלי שם אינה מפילה את `basePackages()`, והשם
  // הפגום נשאר כמות שהוא ולא נדרס במחרוזת ריקה — הראיה היחידה
  // שהרשומה פגומה.
  const tpl = catalog.packages.find((p) => p.category === "cellular");
  catalog.packages.push({ ...tpl, id: "test-noname", name: null });
  try {
    const rebuilt = basePackages();
    const row = rebuilt.find((p) => p.id === "test-noname");
    assert.equal(row.name, null, "השם הפגום נדרס");
    assert.equal(logicName(row), null);
    assert.equal(rebuilt.length, catalog.packages.length);
  } finally {
    catalog.packages.pop();
  }
});

test("חשמל: מסלול בלי spec שמיש מדורג ואינו מפיל את המיון", () => {
  const elec = PACKAGES.find((p) => p.category === "electricity" && isListable(p));
  const other = PACKAGES.find(
    (p) => p.category === "electricity" && isListable(p) && p.id !== elec.id,
  );

  for (const broken of [null, undefined, "x", []]) {
    const bad = { ...elec, id: "test-nospec", spec: broken };
    // שתיקה על שעות נקראת כ"כל השעות", בדיוק כמו רשומה עם `spec` ריק.
    assert.equal(electricityRank(bad), -elec.discountPercent + (discountIsCapped(bad) ? 0.5 : 0));
    assert.equal(afterPrice(bad), electricityRank(bad));
    assert.equal(byPrice(bad, bad), 0);
    // ושני הקוראים שעוברים דרך קומפרטור — הם שהפילו את הדף.
    assert.equal(cheapest([bad, other, elec]).length, 3);
    assert.equal(highlights([bad, other, elec], "electricity").length, 3);
  }

  // ודירוג כל 18 המסלולים של היום לא זז.
  assert.deepEqual(
    PACKAGES.filter((p) => p.category === "electricity" && isListable(p)).map((p) =>
      electricityRank(p),
    ),
    [992, -5, -6, 980, 985, -6, 980, 985, 985, 982, -9.5, -5, -6, -7, -6, 980, -9.5, 985],
  );
});

test("רצועת השירותים: רשומה בלי spec שמיש אינה מפילה את המונים", () => {
  const home = PACKAGES.find((p) => p.category === "home" && isListable(p));
  const base = serviceCounts(PACKAGES);

  for (const broken of [null, undefined, "x", []]) {
    const counts = serviceCounts([...PACKAGES, { ...home, id: "test-nospec", spec: broken }]);
    // היא אינה נספרת באף אריח, והמונים של השאר אינם זזים.
    assert.deepEqual(counts, base, `spec=${JSON.stringify(broken)} הזיז מונה`);
  }

  // והמספרים של היום, כפי שהרצועה מדפיסה אותם.
  assert.deepEqual(base, { cellular: 55, internet: 29, tv: 16, bundle: 13, electricity: 18 });
});

test("רצועת השירותים: דגל טקסטואלי אינו נספר כאינטרנט או כטלוויזיה", () => {
  /*
   * ⚠️ `=== true` ולא הערך עצמו — אותו שער שענף הבית ב-`isComparable`
   * קיבל ולא הוחל כאן. `"false"` כמחרוזת הוא אמת ב-JS, ולכן הרצועה
   * הייתה סופרת שירות שהדגל שלו דווקא כבוי בזמן שהמחשבון באותו עמוד
   * סופר אחרת.
   */
  const home = PACKAGES.find(
    (p) => p.category === "home" && isListable(p) && p.spec.hasInternet && p.spec.hasTv,
  );
  const base = serviceCounts(PACKAGES);
  const counts = serviceCounts([
    ...PACKAGES,
    { ...home, id: "test-strflags", spec: { ...home.spec, hasInternet: "false", hasTv: "false" } },
  ]);
  assert.deepEqual(counts, base);
  // והדגל האמיתי כן נספר, כדי שהשער לא יהיה "לא סופרים כלום".
  const real = serviceCounts([...PACKAGES, { ...home, id: "test-realflags" }]);
  assert.equal(real.internet, base.internet + 1);
  assert.equal(real.tv, base.tv + 1);
  assert.equal(real.bundle, base.bundle + 1);
});

test("ספקים: ProviderRef פגום או רשומת ספק פגומה אינם מפילים את הרצועה", () => {
  const tpl = PACKAGES.find((p) => p.category === "cellular" && isListable(p));
  const base = providers(PACKAGES);

  // חבילה בלי ספק שמיש אינה לוגו בלי שם — היא פשוט אינה ברצועה.
  for (const broken of [null, undefined, {}, { slug: 7, name: "x", logo: "" }, { slug: "" }]) {
    const rows = providers([...PACKAGES, { ...tpl, id: "test-noprov", provider: broken }]);
    assert.deepEqual(
      rows.map((p) => `${p.slug}:${p.count}`),
      base.map((p) => `${p.slug}:${p.count}`),
      `provider=${JSON.stringify(broken)} שינה את הרצועה`,
    );
  }

  // ורשומה פגומה **ברשימת הספקים של הקטלוג** — נופלת לבד, והספקים
  // שמאחוריה נשארים.
  catalog.providers.push(null);
  try {
    assert.deepEqual(
      providers(PACKAGES).map((p) => `${p.slug}:${p.count}`),
      base.map((p) => `${p.slug}:${p.count}`),
    );
  } finally {
    catalog.providers.pop();
  }

  // ו-12 הספקים של היום, עם המונים שהרצועה מדפיסה.
  assert.deepEqual(
    base.map((p) => `${p.slug}:${p.count}`),
    [
      "cellcom:27",
      "golan:18",
      "partner:12",
      "hot-mobile:10",
      "pelephone:7",
      "hot:7",
      "bezeq:7",
      "wecom:6",
      "hot-energy:4",
      "yes:3",
      "bezeq-energy:3",
      "sting-tv:2",
    ],
  );
});
