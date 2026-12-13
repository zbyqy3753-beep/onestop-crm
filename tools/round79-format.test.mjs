/**
 * סבב 79 — שני שערים ב-`format.ts`, שניהם אותה מחלקה: הצהרה שהרשומה
 * מסרה והקורא לא ידע לקרוא.
 *
 * 1. `oneTimeFeeInProse` דרש **סימן מטבע**, ומחבר של `:?` בלבד. ארבע
 *    רשומות חיות כותבות `דמי חיבור 20.90 למנוי` (id 42), `9.90`
 *    (id 57) ו-`10.90` (ids 45, 46) — בלי `₪` ובלי `ש"ח` כלל — ואחת
 *    כותבת `דמי מעבר בסך 50 ₪` (id 31), שנושאת דווקא מטבע ונופלת על
 *    המילה שבאמצע. התקדים לכיוון התיקון כתוב באותו קובץ: ה-`hug`
 *    ב-`privateHomeInstallation` נוסף בדיוק בשביל `בית פרטי 499`
 *    החשוף.
 *
 *    ⚠️ והצמידות בחלופה החשופה היא `[ \t]{0,3}` ולא `\s*`, מאותו
 *    טעם שה-`hug` מתעד: בלי מטבע, המספר הבא בפרוזה אינו בהכרח סכום.
 *    שתי החלופות **עם** המטבע נשארו `\s*`, כי ארבע רשומות גולן
 *    (ids 24, 25, 30, 35) כותבות `עלות SIM:` ואחריו שני מעברי שורה
 *    ואז `₪0` — ההידוק היה מוחק את השורות שהשער נכתב בשבילן.
 *
 * 2. `EXTENDER_WORD` לא הכיר `MESH`, השם הלובני של אותו ציוד. חמש
 *    רשומות סלקום (ids 92, 102, 107, 108, 109) כותבות
 *    `• מחיר MESH – 14.9 ₪ לחודש` על מה שאחיותיהן קוראות לו "מגדיל
 *    טווח" — אותה אסימטריית אוצר-מילים שההערה על `ממיר`/`סטרימר`
 *    מתעדת. המילה **לא** נכנסה ל-`EXTENDER_WORD_LOOSE`: שם הקורא הוא
 *    קורא העלות של יחידה **נוספת**, ו-`מחיר MESH` הוא על הראשונה —
 *    ההכרעה הפתוחה מסבב 51, שהתיקון הזה אינו נוגע בה.
 *
 * ⚠️ **אפס תזוזה נמדדה בשניהם.** חמש הקריאות החדשות ב-(1) תואמות
 * בדיוק את ה-`spec` שאותן רשומות נושאות (20.9 / 9.9 / 10.9 / 10.9 /
 * 50) — והקורא נקרא רק כשהשדה `null`, כלומר אפס תזוזה היום וההתאמה
 * ל-`spec` היא הראיה שהקריאה נכונה. ב-(2) הצרכן היחיד הוא
 * `EXTENDER_INCLUDED`, שדורש `כולל`/`כלול` סמוך, וחמשת המשפטים
 * מוכרים את הציוד בכסף. נמדד על 109 הרשומות: `priceNote`,
 * `cardStats` ו-`detailRows` של כולן, וכל זוגות `compareRows` בתוך
 * קטגוריה — זהים תו-בתו. שערים לרענון שישמיט את השדות.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const { detailRows, compareRows } = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));

/** שיבוט שבו השדה ב-`spec` הוסר — המצב היחיד שבו קורא הפרוזה נקרא. */
const blind = (base, field, text) => ({
  ...base,
  name: "x",
  description: text,
  benefits: "",
  spec: { ...base.spec, [field]: null },
});

/** הערך שהשורה המבוקשת מדפיסה, או `undefined` כשאין שורה. */
const rowOf = (pkg, label) => detailRows(pkg).find((r) => r.label === label)?.value;

test("oneTimeFeeInProse: מספר בלי מטבע הוא סכום", () => {
  const base = byId("42"); // דמי חיבור 20.90 למנוי — בלי ₪ ובלי ש"ח
  assert.equal(rowOf(blind(base, "connectionFee", "דמי חיבור 20.90 למנוי"), "דמי חיבור"), "₪20.9");
  assert.equal(rowOf(blind(base, "connectionFee", "דמי חיבור 9.90"), "דמי חיבור"), "₪9.9");
  assert.equal(rowOf(blind(base, "connectionFee", "דמי חיבור: 10.90"), "דמי חיבור"), "₪10.9");
  // והמחבר שבאמצע, על הצורה שנושאת דווקא מטבע (id 31).
  assert.equal(rowOf(blind(base, "connectionFee", "דמי חיבור בסך 50 ₪"), "דמי חיבור"), "₪50");
  assert.equal(rowOf(blind(base, "connectionFee", "דמי חיבור על סך 50 ₪"), "דמי חיבור"), "₪50");
  assert.equal(rowOf(blind(base, "connectionFee", "דמי חיבור של 50 ₪"), "דמי חיבור"), "₪50");
});

test("oneTimeFeeInProse: הצמידות בחלופה החשופה אינה חוצה שורה", () => {
  // האינווריאנט שה-`hug` ב-`privateHomeInstallation` מתעד: בלי מטבע,
  // המספר של השורה הבאה אינו עלות החיבור.
  const base = byId("42");
  assert.equal(
    rowOf(blind(base, "connectionFee", "דמי חיבור\nמהירות הורדה: 0.01"), "דמי חיבור"),
    undefined,
  );
});

test("oneTimeFeeInProse: `עלות SIM:` ואחריו מעבר שורה ומטבע עדיין נקרא", () => {
  // ההידוק נשאר מחוץ לשתי החלופות עם המטבע — ids 24/25/30/35.
  for (const id of ["24", "25", "30", "35"]) {
    const p = byId(id);
    assert.ok(rowOf(p, "עלות SIM") !== undefined, `id ${id}: עלות SIM`);
    assert.ok(rowOf(p, "דמי חיבור") !== undefined, `id ${id}: דמי חיבור`);
  }
});

test("oneTimeFeeInProse: חמש הקריאות החדשות תואמות את ה-spec שהרשומה נושאת", () => {
  // זו הראיה שהקריאה נכונה, וגם למה אפס תזוזה נמדדה.
  for (const [id, field, text, expected] of [
    ["42", "connectionFee", "דמי חיבור 20.90 למנוי", 20.9],
    ["57", "connectionFee", "דמי חיבור 9.90", 9.9],
    ["46", "connectionFee", "דמי חיבור 10.90", 10.9],
    ["45", "connectionFee", "דמי חיבור 10.90", 10.9],
    ["31", "transferFee", "דמי מעבר בסך 50 ₪ למנוי.", 50],
  ]) {
    const base = byId(id);
    assert.equal(base.spec[field], expected, `id ${id}: ה-spec`);
    const label = field === "connectionFee" ? "דמי חיבור" : "דמי מעבר";
    assert.equal(rowOf(blind(base, field, text), label), rowOf(base, label), `id ${id}: ${label}`);
  }
});

test("EXTENDER_WORD: `כולל MESH` הוא אותה הצהרה כמו `כולל מגדיל טווח`", () => {
  const base = byId("115");
  const says = (text) => rowOf({ ...base, name: "x", description: text, benefits: "" }, "מגדיל טווח");
  assert.equal(says("כולל נתב+מגדיל טווח"), says("כולל נתב+MESH"));
  assert.ok(says("כולל נתב+MESH") !== undefined, "השורה מודפסת");
  // ⚠️ והשלילה שומרת: `ללא`/`אינו` לפני `כולל` אינם הכללה.
  assert.equal(says("ללא כולל MESH"), undefined);
});

test("EXTENDER_WORD: חמש רשומות ה-MESH לא זזו", () => {
  // `מחיר MESH – 14.9 ₪ לחודש` מוכר את הציוד בכסף, לא מכליל אותו.
  for (const id of ["92", "102", "107", "108", "109"]) {
    assert.equal(rowOf(byId(id), "מגדיל טווח"), undefined, `id ${id}`);
  }
});

test("סבב 79: הכרטיסים וטבלת ההשוואה לא זזו", () => {
  // דגימה מקובעת מתוך הסחיפה המלאה (109 כרטיסים + כל זוגות ההשוואה
  // בתוך קטגוריה, שחזרו זהים תו-בתו).
  assert.equal(rowOf(byId("157"), "ממיר נוסף"), "₪15");
  assert.equal(rowOf(byId("115"), "מגדיל טווח"), "כלול במחיר");
  assert.equal(rowOf(byId("19"), "דמי חיבור"), "₪79.9");
  assert.equal(rowOf(byId("31"), "דמי מעבר"), "₪50");
  const cmp = compareRows([byId("92"), byId("102")]);
  assert.ok(!cmp.some((r) => r.label === "מגדיל טווח"), "אין שורת מגדיל טווח בזוג ה-MESH");
});
