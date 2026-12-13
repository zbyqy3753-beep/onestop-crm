/**
 * סבב 78 — חמישה שערי נוסח ב-`format.ts`, ומדרגת כמות אחת שחזרה למסך.
 *
 * ארבעה מהשישה הם אותה מחלקה שחוזרת בקובץ: תיקון שהוחל על עותק אחד
 * ולא על אחיו. החמישי הוא ענף **מת** — `\b` אחרי אות עברית, שאינה
 * `\w` ב-JS. והשישי הוא היחיד בסבב שמזיז מספר על המסך.
 *
 * 1. `EXTENDER_INCLUDED_BARE` — סדר המילים ההפוך (`מגדיל טווח: כלול
 *    במחיר`), ש-`ROUTER_INCLUDED_BARE` ו-`VOD_INCLUDED` כבר נושאים.
 * 2. `דמי מעבר` — השורה השלישית בבלוק העמלות, שנשארה הקוראת היחידה
 *    של ה-`spec` לבדו אחרי ששתי אחיותיה קיבלו `oneTimeFeeInProse`.
 * 3. `maxMonthlyBill` — `isMoney` במקום `typeof === "number"`: `NaN`
 *    עבר והדפיס `מיועד לחשבונית חודשית: עד —`.
 * 4. `SINGLE_UNIT_PRICE[1]` — `(?!\d)` במקום `\b`, שהשאיר את הענף
 *    `מנוי אחד` מת למרות שההערה מעליו מצהירה על שתי הצורות.
 * 5. `promoNoteRises` — מפריד אלפים: `1,200` נקרא כ-`200`.
 *
 * ⚠️ **אפס תזוזה נמדדה בחמשת אלה** על הקטלוג של היום (109 רשומות):
 * `detailRows`, `priceNote`, `usableLineTiers`, `promoNoteRises`
 * ו-`promoNoteLabel` זהים בית-בית לכל הרשומות. אלה שערים לרענון הבא.
 *
 * ⚠️ ו-**6: `PROSE_TIER[0]` — התיקון היחיד בסבב שמזיז מספר.** id 48
 * מקבלת את השורה `מחיר לפי מספר קווים: 2 קווים ומעלה ₪25.9`, שהדף
 * הדפיס עליה `—`. זו תזוזה מכוונת: הרשומה נוקבת בהנחה במפורש, ו-`—`
 * מול id 129 ו-id 11 בטבלת ההשוואה היה הכחשה שלה. הבריכה (11 סלולר /
 * 2 בית) ו-180 הבחירות במנוע לא זזו — זו שורת תצוגה ולא שער מנוע.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const {
  detailRows,
  priceNote,
  usableLineTiers,
  promoNoteRises,
  promoNoteLabel,
  extenderIncludedInProse,
} = await import("../src/app/lp/catalog/format.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));
const rowOf = (pkg, label) => detailRows(pkg).find((r) => r.label === label) ?? null;

test("מגדיל טווח: שני סדרי המילים, כמו באח שכבר נושא אותם", () => {
  // ארבע הרשומות שכותבות את ההצהרה בסדר ההפוך. הדגל מושמט כאן כי
  // `detailRows` קוראת את הפרוזה רק על `null` — זו תצורת הרענון.
  for (const id of ["70", "71", "72", "154"]) {
    const p = byId(id);
    assert.equal(p.spec.extenderIncluded, true, `id ${id} נושא את הדגל היום`);
    const dropped = { ...p, spec: { ...p.spec, extenderIncluded: null } };
    assert.equal(extenderIncludedInProse(dropped), true, `id ${id}`);
  }
});

test("מגדיל טווח: השלילה ומפריד הבלוקים אינם נתפסים", () => {
  const base = byId("70");
  const say = (text) => extenderIncludedInProse({ ...base, name: "x", description: text, benefits: "" });
  assert.equal(say("מגדיל טווח (1): כלולים במחיר"), true);
  assert.equal(say("מגדיל טווח: כלול במחיר"), true);
  assert.equal(say("מגדיל טווח לא כלול במחיר"), false);
  assert.equal(say("מגדיל טווח אינו כלול"), false);
  // ⚠️ השער החדש אינו חוצה את מפריד הבלוקים: ids 73/153/159 כותבות
  // `מגדיל טווח` ומיד בבלוק הבא `מגדיל נוסף בעלות של 11.90`, וחלון
  // חופשי היה תופס שם `כלול` של פריט אחר.
  assert.equal(say("מגדיל טווח \n\nמגדיל נוסף בעלות של 11.90 שח"), false);
  assert.equal(say('מגדיל טווח בתוספת 14.90 ש"ח'), false);
  for (const id of ["73", "153", "159", "157", "3"]) {
    const p = byId(id);
    assert.equal(extenderIncludedInProse({ ...p, spec: { ...p.spec, extenderIncluded: null } }), false, `id ${id}`);
  }
});

test("דמי מעבר נקראים מהפרוזה כשהשדה מושמט", () => {
  // שלוש הרשומות שנוקבות בסכום בפרוזה — וכולן נושאות אותו גם ב-`spec`
  // היום, ולכן אפס תזוזה.
  //
  // ⚠️ **סבב 79 הפך את השורה האחרונה כאן.** הטענה שהייתה כתובה בה —
  // "id 31 נושאת את השדה בלי לנקוב בפרוזה" — לא נכונה: היא כותבת
  // `דמי מעבר בסך 50 ₪ למנוי`, והקורא פשוט לא ידע לקרוא את המילה
  // שבאמצע. סבב 79 הוסיף את המחברים `בסך`/`על סך`/`של` (וחלופה
  // למספר בלי מטבע), ולכן בלי השדה הרשומה **כן** מדפיסה ₪50 — אותו
  // סכום שה-`spec` שלה נושא. ראה `round79-format.test.mjs`.
  for (const [id, expected] of [
    ["1", "₪109"],
    ["2", "₪109"],
    ["19", "₪79.9"],
  ]) {
    const p = byId(id);
    const dropped = { ...p, spec: { ...p.spec, transferFee: null } };
    assert.equal(rowOf(dropped, "דמי מעבר")?.value, expected, `id ${id}`);
    assert.equal(rowOf(p, "דמי מעבר")?.value, expected, `id ${id} לא זז`);
  }
  const p31 = byId("31");
  assert.equal(p31.spec.transferFee, 50);
  assert.equal(
    rowOf({ ...p31, spec: { ...p31.spec, transferFee: null } }, "דמי מעבר")?.value,
    "₪50",
  );
  assert.equal(rowOf(p31, "דמי מעבר")?.value, "₪50", "id 31 לא זז");
});

test("תקרת חשבונית: NaN נושר במקום להדפיס 'עד —'", () => {
  const el = PKGS.find((p) => p.category === "electricity" && p.spec);
  const say = (v) => rowOf({ ...el, spec: { ...el.spec, maxMonthlyBill: v } }, "מיועד לחשבונית חודשית");
  assert.equal(say(5000)?.value, "עד ₪5,000");
  assert.equal(say(NaN), null, "NaN הוא number ולכן עבר והדפיס תחילית בלי ערך");
  assert.equal(say(0), null, "תקרה של 0 אינה נתון");
  assert.equal(say("5000"), null, "מחרוזת נושרת");
});

test("מנוי אחד: שתי הצורות מסכימות, ו-10 אינו 1", () => {
  const base = byId("57");
  const mk = (desc) => ({
    ...base,
    price: 35,
    description: desc,
    benefits: "",
    spec: { ...base.spec, lineTiers: null },
  });
  const multi = "למצרפים 2 מנויים ומעלה.";
  // כששער ה"מחיר הוא של בודד" נדלק, ההסתייגות "המחיר מותנה בכמות
  // המנויים" מושתקת — ושתי הצורות הן אותה הצהרה.
  assert.equal(priceNote(mk(`${multi} מנוי 1 תשלום חודשי בסך 35`)), null);
  assert.equal(priceNote(mk(`${multi} מנוי אחד תשלום חודשי בסך 35`)), null, "הענף במילה היה מת");
  // ⚠️ הגידור על הספרה נשמר: `מנוי 10` אינו `מנוי 1`.
  assert.equal(priceNote(mk(`${multi} מנוי 10 תשלום חודשי בסך 35`))?.label, "תנאי המחיר");
  assert.equal(priceNote(mk(multi))?.label, "תנאי המחיר");
});

test("נוסח המבצע: מפריד אלפים נקרא כמספר אחד", () => {
  const p = { ...byId("2"), price: 250 };
  assert.equal(promoNoteRises(p, "לאחר מכן 1200 ₪ לחודש"), true);
  // ⚠️ קודם לכן הרגקס החזיר `1` ו-`200` בנפרד; `1` נשר על סף `>= 10`
  // ו-`200 < 250` הפך את פסק הדין.
  assert.equal(promoNoteRises(p, "לאחר מכן 1,200 ₪ לחודש"), true);
  assert.equal(promoNoteLabel(p, "לאחר מכן 1,200 ₪ לחודש"), "בתום ההטבה:");
  // והכיוון ההפוך נשמר: סכום שקטן מהמחיר אינו עלייה.
  assert.equal(promoNoteRises(p, "לאחר מכן 1,20 ₪ לחודש"), false);
});

test("id 48: מדרגת הכמות שהדף הכחיש חוזרת למסך", () => {
  const p48 = byId("48");
  assert.equal(p48.spec.lineTiers, null, "הרשומה אינה נושאת את השדה");
  assert.deepEqual(usableLineTiers(p48), [{ lines: 2, price: 25.9 }]);
  assert.equal(rowOf(p48, "מחיר לפי מספר קווים")?.value, "2 קווים ומעלה ₪25.9");
  // האחיות שכבר הדפיסו — לא זזו.
  assert.equal(rowOf(byId("129"), "מחיר לפי מספר קווים")?.value, "2 קווים ומעלה ₪35");
});

test("id 48: `של` מתקבלת רק כמגדיל, ולא כיחידת מטבע חופשית", () => {
  const base = byId("48");
  const tiers = (desc) =>
    usableLineTiers({ ...base, name: "x", description: desc, benefits: "", spec: { ...base.spec, lineTiers: null } });
  assert.deepEqual(tiers("2קווים ומעלה 25.9של לקו"), [{ lines: 2, price: 25.9 }]);
  // ⚠️ בלי המגדיל אחריה, `של` אינה מטבע — אחרת כל "בעלות של 11.90"
  // בקטלוג היה נקרא כמחיר מדרגה.
  assert.deepEqual(tiers("2 קווים ומעלה בעלות של 25.9"), []);
  // ⚠️ `לקו` הוא תחילית של `לקוח`, שמופיע 32 פעמים בקטלוג.
  assert.deepEqual(tiers("2 קווים ומעלה 25.9 של לקוחות חדשים"), []);
  // והאינווריאנט שהחלופה נבנתה סביבו נשמר: יחידת נתון בין הסכום
  // למגדיל חוסמת את ההתאמה.
  assert.deepEqual(tiers("2 קווים ומעלה 3000 דקות שיחה לקו"), []);
  assert.deepEqual(tiers("2 קווים ומעלה עד 20GB לקו"), []);
});
