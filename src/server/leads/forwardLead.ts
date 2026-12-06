import { after } from "next/server";
import { prisma } from "@/server/db/client";
import { BRANCHES } from "@/lib/domain/branches";

/**
 * מעביר כל ליד חדש למערכת ONE STOP החדשה (new.one-stop.co.il).
 *
 * המבנה הוא בדיוק זה שסוכם במסמך `docs/partners/outbound-lead-webhook-fields.md`:
 * כל 18 השדות תמיד נשלחים, ושדה ריק יוצא כ-`null` ולא מושמט.
 *
 * מה התשובות אומרות (לפי מה שהם הגדירו):
 *  - 201 הליד נקלט · 200 כבר קיים אצלם → סיימנו, לא שולחים שוב.
 *  - 4xx שגיאה בנתונים → ניסיון חוזר לא יעזור, רק רושמים ללוג.
 *  - 5xx או בלי תשובה → מנסים שוב אחרי המתנה.
 *
 * ⚠️ השליחה רצה ב-`after()`, אחרי שהתשובה למשתמש כבר יצאה: שרת איטי או
 * נפול בצד שלהם לא יכול לעכב או להפיל קליטת ליד אצלנו. מחוץ לבקשה
 * (סקריפט, בדיקה) `after` זורק, ואז פשוט מריצים בלי לחכות.
 *
 * בלי `ONESTOP_NEW_WEBHOOK_URL`/`ONESTOP_NEW_WEBHOOK_KEY` הפונקציה לא עושה
 * כלום, כך שסביבת פיתוח לא שולחת לידים אמיתיים למערכת שלהם.
 */
export function forwardLeadToOneStopNew(leadId: string): void {
  const url = process.env.ONESTOP_NEW_WEBHOOK_URL;
  const key = process.env.ONESTOP_NEW_WEBHOOK_KEY;
  if (!url || !key) return;

  const task = () =>
    deliver(leadId, url, key).catch((err) =>
      console.error(`[forwardLead] ${leadId}: נכשל לגמרי`, err),
    );

  try {
    after(task);
  } catch {
    void task();
  }
}

/** המתנות בין ניסיונות על 5xx או בלי תשובה. סך הכול כדקה וחצי, בתוך זמן הפונקציה. */
const RETRY_DELAYS_MS = [5_000, 20_000, 60_000];

async function deliver(leadId: string, url: string, key: string): Promise<void> {
  const payload = await buildPayload(leadId);
  if (!payload) return;
  const body = JSON.stringify(payload);

  for (let attempt = 0; ; attempt++) {
    let status: number | undefined;
    let text = "";
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key },
        body,
        signal: AbortSignal.timeout(15_000),
      });
      status = res.status;
      text = (await res.text()).slice(0, 300);
    } catch (err) {
      text = err instanceof Error ? err.message : String(err);
    }

    if (status !== undefined && status < 300) return;
    if (status !== undefined && status >= 400 && status < 500) {
      console.error(`[forwardLead] ${leadId}: נדחה ${status} ${text}`);
      return;
    }

    const wait = RETRY_DELAYS_MS[attempt];
    if (wait === undefined) {
      console.error(
        `[forwardLead] ${leadId}: ויתרנו אחרי ${attempt + 1} ניסיונות, אחרון ${status ?? "בלי תשובה"} ${text}`,
      );
      return;
    }
    await new Promise((r) => setTimeout(r, wait));
  }
}

async function buildPayload(leadId: string) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      assignee: { select: { name: true } },
      notes: { orderBy: { createdAt: "asc" }, take: 1, select: { body: true } },
    },
  });
  if (!lead) return null;

  const { branch, branchWorker } = branchFromSourceDetail(lead.sourceDetail);

  return {
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
    email: lead.email ?? null,
    city: lead.city ?? null,
    category: lead.category ?? null,
    packageName: lead.packageName ?? null,
    currentProvider: lead.currentProvider ?? null,
    message: lead.notes[0]?.body ?? null,
    source: lead.source,
    sourceDetail: lead.sourceDetail ?? null,
    branch,
    branchWorker,
    kind: lead.kind,
    status: lead.status,
    priority: lead.priority,
    assignee: lead.assignee?.name ?? null,
    createdAt: lead.createdAt.toISOString(),
  };
}

/**
 * הסניף לא נשמר בליד כשדה, רק בתוך `sourceDetail` בפורמט של
 * `branchSourceDetail`: `<שותף> – <סניף>` ואולי `– <עובד>`. מזהים את הסניף
 * רק כששם המקטע תואם בדיוק לשם ברשימת הסניפים, כדי שמקור חופשי שבמקרה
 * מכיל מקף לא יהפוך ל"סניף".
 */
function branchFromSourceDetail(detail: string | null): {
  branch: string | null;
  branchWorker: string | null;
} {
  const parts = detail?.split(" – ") ?? [];
  const name = parts[1];
  if (!name || !BRANCHES.some((b) => b.name === name)) {
    return { branch: null, branchWorker: null };
  }
  return { branch: name, branchWorker: parts[2] ?? null };
}
