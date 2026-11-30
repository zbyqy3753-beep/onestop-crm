import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const {
  computeSaving,
  declaresRiseInText,
  monthlySurchargePerLine,
  routerPricedSeparately,
  isComparable,
  MAX_LINES,
} = await import("../src/app/lp/catalog/savings.ts");

const ALL = basePackages();
const byId = (id) => ALL.find((p) => String(p.id) === String(id));
/** שיבוט של רשומה אמיתית שכל הפרוזה שלה הוחלפה במשפט אחד נבדק. */
const twin = (id, description) => ({ ...byId(id), id: `${id}X`, description });

/*
 * ─────────────────────────────────────────────────────────────────────
 * סבב 69, `savings.ts`. שלושה שערים, ובכולם אותו דפוס שהקובץ מתעד
 * שוב ושוב: הצהרה אחת, שני נוסחים, ושער שמכיר אחד מהם. כל שלושת
 * התיקונים הם **אפס תזוזה** בקטלוג של היום — הבריכה (11 סלולר,
 * 2 בית) והבחירה בכל מסלול וכמות זהות לפני ואחרי, וכל 109 דגלי
 * השערים זהים. הם שערים לרענון הבא, וכולם בכיוון הפסילה.
 * ─────────────────────────────────────────────────────────────────────
 */

/* ── 1. `RISE_IN_TEXT` לא הכיר אף פועל של עליית מחיר ──────────────── */

/*
 * כל 40+ הטוקנים בשער היו ציוני **זמן** (`לאחר מכן`, `מחודש ה`,
 * `בתום התקופה`, `למשך שנה`), ואף אחד לא היה הפועל עצמו. שתי
 * הרשומות החיות שאומרות את זה בפועל נתפסות **רק** בזכות חצי המשפט
 * השכן: id 91 על `לאחר שנה`, ו-id 89 על `לאחר מכן`.
 */
test("שתי הרשומות החיות שמצהירות על עלייה בפועל ממשיכות להיפסל", () => {
  const p91 = byId("91");
  assert.match(p91.description, /לאחר שנה משתנה ל 5G ב 57.9/);
  assert.equal(declaresRiseInText(p91), true);
  assert.match(byId("89").description, /לאחר מכן עולה ל199שח/);
  assert.equal(declaresRiseInText(byId("89")), true);
});

/*
 * id 91 היא בעלת ה-`price` הנמוך בכל בריכת הסלולר (₪21.9), ומוחזקת
 * בחוץ היום רק בזכות `priceAfterPromo: 57.9`. רענון שיכתוב את אותה
 * עובדה בפועל לבדו היה הופך אותה לנבחרת בכל כמות קווים.
 */
test("הפועל לבדו מספיק לפסילה, בשש הצורות", () => {
  for (const verb of ["עולה", "יעלה", "מתייקר", "יתייקר", "משתנה", "ישתנה"]) {
    const t = twin("121", `המחיר ${verb} ל 57.9`);
    assert.equal(declaresRiseInText(t), true, verb);
    assert.equal(isComparable(t, "cellular"), false, verb);
  }
});

/*
 * ⚠️ והספרה אחרי ה-`ל` היא כל ההבחנה. `משתנה **לפי** כמות המנויים`
 * הוא התנאי ש-`afterPriceDependsOnLines` קורא — תלות בכמות, לא
 * עלייה בזמן — ובלי דרישת הספרה הוא היה נפסל כאן בטעות.
 */
test("תלות בכמות אינה עלייה בזמן ואינה נפסלת כאן", () => {
  const t = twin("121", "המחיר משתנה לפי כמות המנויים");
  assert.equal(declaresRiseInText(t), false);
  assert.equal(isComparable(t, "cellular"), true);
});

/* ── 2. `בתשלום` — טריגר שהיה בשער אחד מתוך שלושה ─────────────────── */

/*
 * שלושת השערים האלה קוראים את אותה מחלקת הצהרה ("הסכום הזה אינו
 * במחיר הגדול"). `PHONE_LINE_SURCHARGE` מנה ארבעה טריגרים
 * (`ב?תוספת|בתשלום|בעלות|תמורת`), ושני התאומים מנו שלושה.
 */
test("בתשלום פוסל את החיוב החודשי לקו, כמו שני אחיו", () => {
  for (const w of ["בתוספת", "בעלות", "בתשלום"]) {
    const t = twin("121", `${w} של 8 ₪ לחודש לכל קו`);
    assert.equal(monthlySurchargePerLine(t), true, w);
    assert.equal(isComparable(t, "cellular"), false, w);
  }
});

test("בתשלום פוסל נתב שמחירו בנפרד, כמו שני אחיו", () => {
  for (const w of ["בתוספת", "בעלות", "בתשלום"]) {
    const t = twin("157", `נתב ${w} 20 ש"ח לחודש`);
    assert.equal(routerPricedSeparately(t), true, w);
    assert.equal(isComparable(t, "home"), false, w);
  }
});

/* ── 3. `דמי טיפול` — העמלה החודשית שלא הייתה ברשימה ─────────────── */

/*
 * `שימוש` ו-`שכירות` היו ברשימה; `חיבור`, `סים`, `מעבר`, `פריסת`
 * ו-`התקנה` הם חד-פעמיים ושייכים לשורות ה-`fee`; `טיפול` הוא חודשי
 * בדיוק כמו שני הראשונים, ונשאר בחוץ.
 */
test("דמי טיפול חודשי פוסלים, כמו דמי שימוש ודמי שכירות", () => {
  for (const w of ["שימוש", "שכירות", "טיפול"]) {
    const t = twin("121", `דמי ${w} חודשי בסך 8 ₪ לכל קו`);
    assert.equal(monthlySurchargePerLine(t), true, w);
    assert.equal(isComparable(t, "cellular"), false, w);
  }
});

/*
 * ⚠️ והצורה החד-פעמית **אינה** נפסלת. id 53 כותבת `דמי טיפול
 * בהוראת קבע חדש פעמי 40 ועלות חודשית של 7.9` — העמלה שם היא
 * חד-פעמית, והיא שייכת לשורת `fee` ולא לשער החיוב החודשי. (id 53
 * נפסלת ממילא על החצי השני של אותו משפט, `עלות חודשית`.)
 */
test("דמי טיפול חד-פעמיים אינם חיוב חודשי", () => {
  const t = twin("121", "דמי טיפול בהוראת קבע חדש פעמי 40");
  assert.equal(monthlySurchargePerLine(t), false);
  assert.equal(isComparable(t, "cellular"), true);
  assert.match(byId("53").description, /דמי טיפול בהוראת קבע חדש פעמי 40/);
});

/* ── 4. האינווריאנט של הסבב: אפס תזוזה בקטלוג של היום ─────────────── */

/*
 * הערך של שלושת התיקונים הוא כולו ברענון הבא — ולכן המדידה שהם
 * אינם מזיזים דבר היום היא מה שצריך להיות מקובע. `packages.json`
 * מתעדכן לבד מאז (`catalog-sync.yml`), כלומר הבדיקה הזו היא גם
 * ההתראה אם רענון עתידי כן יזיז את הבריכה.
 */
test("הבריכה והבחירה בכל מסלול וכמות לא זזו", () => {
  assert.deepEqual(
    ALL.filter((p) => isComparable(p, "cellular")).map((p) => String(p.id)),
    ["91", "65", "66", "90", "93", "116", "117", "121", "25", "30", "35"],
  );
  assert.deepEqual(
    ALL.filter((p) => isComparable(p, "home")).map((p) => String(p.id)),
    ["157", "3"],
  );
  for (let n = 1; n <= MAX_LINES; n++) {
    assert.equal(String(computeSaving(ALL, "cellular", n, 500).pick.id), n === 1 ? "121" : "117");
    assert.equal(String(computeSaving(ALL, "home", n, 500).pick.id), "157");
  }
});

/*
 * ושלושת הטוקנים החדשים אינם מוסיפים ולו פסילה אחת: כל רשומה
 * שנפסלת היום על אחד משלושת השערים נפסלת גם בלעדיהם. נמדד כאן
 * כמספר הפסילות, שהוא מה שהשתנה אילו טוקן היה תופס פרוזה חיה.
 */
test("שלושת הטוקנים החדשים אינם מוסיפים פסילה על 109 הרשומות", () => {
  const count = (fn) => ALL.filter(fn).length;
  assert.equal(count(declaresRiseInText), 50);
  assert.equal(count(monthlySurchargePerLine), 4);
  assert.equal(count(routerPricedSeparately), 10);
});
