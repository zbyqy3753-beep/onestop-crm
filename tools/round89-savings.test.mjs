/**
 * סבב 89 — שער התוסף קיבל את שתי הצורות השכנות שהתאומים שלו כבר קוראים.
 *
 * **1. `LATER_ANCHOR` לא הכיר את הפועל ש-`RISE_IN_TEXT` כן מכיר.**
 * `RISE_IN_TEXT` קיבל במפורש שתי חלופות פועל
 * (`עולה|יעלה|מתייקר|יתייקר|משתנה|ישתנה`) בנימוק שכל 40+ הטוקנים שמעליו
 * הם ציוני **זמן**, "כלומר השער מזהה מתי המחיר משתנה ולא את העובדה
 * שהוא משתנה". `LATER_ANCHOR` — הלקסיקון התאום, שההערה שמעליו קובעת
 * "אותו לקסיקון, ולא רשימה מקוצרת", ושלושה סבבים (85, 87, 88) כבר
 * השלימו אליו עוגנים אחרים — נשאר בלי אף אחת מהן. הצורה חיה בקטלוג:
 * id 89 כותבת `לאחר מכן עולה ל199שח` ו-id 91 כותבת
 * `לאחר שנה משתנה ל 5G ב 57.9`, ושתיהן נתפסות היום רק בזכות חצי המשפט
 * השכן. הכיוון הוא **ניפוח**: העוגן החסר משתיק את השער ומכניס רשומה
 * לבריכה. `עולה` נשאר בחוץ במכוון — בהווה הוא גם "מחירו".
 *
 * **2. `ADDON_PAID_THEN_FREE` דרש צמידות בין מילת החיוב לסכום.** בין
 * `ב?עלות|ב?תוספת|ב?תשלום|תמורת` לבין הסכום הותרה המילה `של` בלבד,
 * בזמן ששני השערים התאומים שההערה מעל החלופה מצטטת כתקדים
 * (`ROUTER_PRICED_SEPARATELY`, `PHONE_LINE_SURCHARGE`) מחזיקים שניהם
 * חלון בדיוק בשביל שם הפריט שנדחף לשם. והצורה חיה בקטלוג מילה במילה
 * בשתי רשומות — ids 104 ו-158:
 * `עלות נתב אינטרנט 20שח (יש הטבה על הנתב למשך שנה ללא עלות)`.
 *
 * **אפס תזוזה במספרים**, נמדד לפני ואחרי: הבריכה נשארת 11 סלולר
 * (25,30,35,65,66,90,91,93,116,117,121) / 2 בית (3,157), והבחירה בכל
 * מסלול × 1..10 קווים זהה (121 בקו בודד, 117 מ-2 קווים, 157 בבית).
 * קבוצת `addonFreeThenPaid` כן גדלה ל-{53,54,70,83,104,123,158} —
 * ids 104 ו-158 נפסלות ממילא ב-`routerPricedSeparately`, ולכן אף מספר
 * על המסך אינו זז. חמש הבדיקות שקיבעו את הקבוצה הישנה עודכנו עם הערה.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const { basePackages } = await import("../src/app/lp/catalog/catalog.ts");
const sv = await import("../src/app/lp/catalog/savings.ts");

const PKGS = basePackages();
const byId = (id) => PKGS.find((p) => String(p.id) === String(id));
const ids = (f) =>
  PKGS.filter(f)
    .map((p) => String(p.id))
    .sort((a, b) => Number(a) - Number(b));

/** id 70 עם המשפט החי שלה, כשרק מילת העוגן מוחלפת. */
const anchored = (anchor) => ({
  ...structuredClone(byId(70)),
  id: "t",
  name: "סיב 1000/100 כולל NEXT TV",
  benefits: null,
  priceAfterPromoNote: null,
  description: `2 חודשים 12 ערוצי דרמות חינם ${anchor} 49.9`,
});

test("`LATER_ANCHOR` קורא את הפועל, לא רק את ציון הזמן שלצידו", () => {
  /*
   * לפני התיקון כל חמשת הפעלים החזירו `false`, id 70 נכנסה לבריכת
   * הבית ונעשתה הנבחרת (135 מול 149 של id 157), והכותרת על חשבון של
   * ₪350 עלתה מ-₪2,412 בשנה ל-₪2,580 — ₪168 שנבנים על מחיר שהרשומה
   * מגבילה לחודשיים-שלושה.
   */
  for (const verb of ["יעלה ל", "מתייקר ל", "יתייקר ל", "משתנה ל", "ישתנה ל"]) {
    const pkg = anchored(verb);
    assert.equal(sv.addonFreeThenPaid(pkg), true, verb);
    assert.equal(sv.isComparable(pkg, "home"), false, verb);
  }
  // והעוגן התאום שהשער כן הכיר מאז ומתמיד — אותה תוצאה.
  assert.equal(sv.addonFreeThenPaid(anchored("לאחר מכן")), true);

  /*
   * ⚠️ `עולה` **אינו** בחלופה, לבדו מכל השש, מאותו נימוק מילה במילה
   * שמנמק את היעדרו מהחלופה השנייה ב-`RISE_IN_TEXT`: בהווה הוא גם
   * "מחירו" (`הראוטר עולה 20 ש"ח לחודש`), ואז כל משפט שמצרף סימן חינם
   * לחיוב ציוד היה נקרא כתוסף חינם-ואז-בתשלום.
   */
  assert.equal(sv.addonFreeThenPaid(anchored("עולה ל")), false, "`עולה` בחוץ במכוון");

  // הצורות חיות בקטלוג, ושתיהן נתפסות כבר היום דרך חצי המשפט השכן.
  assert.match(byId(89).description ?? "", /עולה ל/);
  assert.match(byId(91).description ?? "", /משתנה ל/);
});

test("`ADDON_PAID_THEN_FREE` מתיר את שם הפריט בין מילת החיוב לסכום", () => {
  const say = (text) => ({
    ...structuredClone(byId(70)),
    id: "t",
    name: "סיב",
    benefits: null,
    priceAfterPromoNote: null,
    description: text,
  });

  // הצורה החיה של ids 104 ו-158, מילה במילה.
  assert.equal(
    sv.addonFreeThenPaid(say("עלות נתב אינטרנט 20שח (יש הטבה על הנתב למשך שנה ללא עלות)")),
    true,
    "שם הפריט בין מילת החיוב לסכום",
  );
  // אותה הצהרה על פריט שאינו ציוד — הצורה שלא נקראה בכלל.
  assert.equal(
    sv.addonFreeThenPaid(say("עלות ערוצי דרמות 49.9 שח (יש הטבה למשך חודשיים ללא עלות)")),
    true,
  );
  // והסדר הצמוד, שנתפס גם לפני התיקון, לא נשבר.
  assert.equal(
    sv.addonFreeThenPaid(say('ערוצי דרמות בעלות של 49.9 שח (הטבה של חודשיים ללא עלות)')),
    true,
  );
  /*
   * ⚠️ וההכרעה שההערה מעל החלופה מגנה עליה לא זזה: `ב?עלות` הוא גם
   * הנוסח שבו הקטלוג מציג את מחיר החבילה **עצמו** (id 157 —
   * `בעלות של 149 ש"ח`), וסכום ששווה ל-`price` אינו תוסף עליו.
   */
  const self = { ...say('בעלות של 119 ש"ח, חודש ראשון חינם'), price: 119 };
  assert.equal(sv.addonFreeThenPaid(self), false, "מחיר החבילה אינו תוסף");

  // ושתי הרשומות החיות נקראות עכשיו, ולא רק דרך המילה "נתב".
  for (const id of [104, 158]) {
    assert.equal(sv.addonFreeThenPaid(byId(id)), true, String(id));
    assert.equal(sv.routerPricedSeparately(byId(id)), true, `${id} נפסלת ממילא`);
  }
});

test("אפס תזוזה: הבריכה והבחירה בכל מסלול וכמות", () => {
  assert.deepEqual(
    ids((p) => sv.isComparable(p, "cellular")),
    ["25", "30", "35", "65", "66", "90", "91", "93", "116", "117", "121"].sort(
      (a, b) => Number(a) - Number(b),
    ),
  );
  assert.deepEqual(ids((p) => sv.isComparable(p, "home")), ["3", "157"]);
  assert.deepEqual(ids(sv.addonFreeThenPaid), ["53", "54", "70", "83", "104", "123", "158"]);

  for (let lines = 1; lines <= 10; lines++) {
    const cell = sv.computeSaving(PKGS, "cellular", lines, 300);
    assert.equal(String(cell.pick?.id), lines === 1 ? "121" : "117", `cellular ${lines}`);
    assert.equal(cell.perLine, lines === 1 ? 34 : 29.9, `cellular perLine ${lines}`);
    const home = sv.computeSaving(PKGS, "home", lines, 300);
    assert.equal(String(home.pick?.id), "157", `home ${lines}`);
    assert.equal(home.yearly, 1812, `home yearly ${lines}`);
  }
});
