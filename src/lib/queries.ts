import "server-only";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  activityTxns,
  feePeriods,
  ledger,
  members,
  payments,
  settings,
  users,
} from "@/db/schema";
import { currentTerm } from "@/lib/periods";
import { todayISO } from "@/lib/money";

export type Settings = {
  societyName: string;
  defaultFee: number;
};

export async function getSettings(): Promise<Settings> {
  const rows = await db.select().from(settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    societyName: map.get("society_name") ?? "Sociedad Familiar",
    defaultFee: Number(map.get("default_fee") ?? 50) || 50,
  };
}

export async function getCashSummary(): Promise<{
  income: number;
  expense: number;
  balance: number;
}> {
  const rows = await db
    .select({
      type: ledger.type,
      total: sql<string>`coalesce(sum(${ledger.amountCents}), 0)::text`,
    })
    .from(ledger)
    .groupBy(ledger.type);
  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.type === "ingreso") income = Number(row.total);
    else expense = Number(row.total);
  }
  return { income, expense, balance: income - expense };
}

export async function getMonthlySummary(): Promise<
  { month: string; income: number; expense: number }[]
> {
  const rows = await db
    .select({
      month: sql<string>`to_char(${ledger.occurredAt}, 'YYYY-MM')`,
      type: ledger.type,
      total: sql<string>`coalesce(sum(${ledger.amountCents}), 0)::text`,
    })
    .from(ledger)
    .groupBy(sql`to_char(${ledger.occurredAt}, 'YYYY-MM')`, ledger.type)
    .orderBy(sql`to_char(${ledger.occurredAt}, 'YYYY-MM') asc`);
  const map = new Map<string, { month: string; income: number; expense: number }>();
  for (const row of rows) {
    const entry = map.get(row.month) ?? { month: row.month, income: 0, expense: 0 };
    if (row.type === "ingreso") entry.income = Number(row.total);
    else entry.expense = Number(row.total);
    map.set(row.month, entry);
  }
  return [...map.values()];
}

export async function listMembers(all = false) {
  const rows = await db.select().from(members).orderBy(asc(members.lastName), asc(members.firstName));
  return all ? rows : rows.filter((m) => m.status === "activo");
}

export async function listPeriods(year: number) {
  return db
    .select()
    .from(feePeriods)
    .where(eq(feePeriods.year, year))
    .orderBy(asc(feePeriods.term));
}

export async function listPayments(year: number) {
  return db
    .select({
      id: payments.id,
      memberId: payments.memberId,
      periodId: payments.periodId,
      amountCents: payments.amountCents,
      paidAt: payments.paidAt,
      method: payments.method,
      note: payments.note,
      year: feePeriods.year,
      term: feePeriods.term,
    })
    .from(payments)
    .innerJoin(feePeriods, eq(feePeriods.id, payments.periodId))
    .where(eq(feePeriods.year, year));
}

export async function listYears(): Promise<number[]> {
  const rows = await db
    .selectDistinct({ year: feePeriods.year })
    .from(feePeriods)
    .orderBy(desc(feePeriods.year));
  const years = rows.map((r) => r.year);
  const current = new Date().getFullYear();
  if (!years.includes(current)) years.unshift(current);
  return years;
}

export type MemberQuotaRow = {
  member: typeof members.$inferSelect;
  cells: {
    periodId: number;
    term: number;
    paid: boolean;
    amountCents: number;
    overdue: boolean;
    paymentId: number | null;
    paidAt: string | null;
  }[];
  paidTotal: number;
  expectedTotal: number;
  paidCount: number;
};

export async function getQuotaMatrix(
  year: number,
): Promise<{ periods: (typeof feePeriods.$inferSelect)[]; rows: MemberQuotaRow[] }> {
  const [periods, memberRows, paymentRows] = await Promise.all([
    listPeriods(year),
    db.select().from(members).orderBy(asc(members.lastName), asc(members.firstName)),
    listPayments(year),
  ]);

  const paymentMap = new Map<string, (typeof paymentRows)[number]>();
  for (const payment of paymentRows) {
    paymentMap.set(`${payment.memberId}-${payment.periodId}`, payment);
  }
  const today = todayISO();

  const rows = memberRows.map((member) => {
    let paidTotal = 0;
    let expectedTotal = 0;
    let paidCount = 0;
    const cells = periods.map((period) => {
      const payment = paymentMap.get(`${member.id}-${period.id}`);
      const overdue = period.dueDate <= today;
      if (overdue) expectedTotal += period.amountCents;
      if (payment) {
        paidTotal += payment.amountCents;
        paidCount += 1;
      }
      return {
        periodId: period.id,
        term: period.term,
        paid: Boolean(payment),
        amountCents: payment?.amountCents ?? period.amountCents,
        overdue,
        paymentId: payment?.id ?? null,
        paidAt: payment?.paidAt ?? null,
      };
    });
    return { member, cells, paidTotal, expectedTotal, paidCount };
  });

  return { periods, rows };
}

export async function getMemberPaymentHistory(memberId: number, year: number) {
  const [periods, paymentRows] = await Promise.all([
    listPeriods(year),
    db
      .select({
        id: payments.id,
        periodId: payments.periodId,
        amountCents: payments.amountCents,
        paidAt: payments.paidAt,
        method: payments.method,
      })
      .from(payments)
      .innerJoin(feePeriods, eq(feePeriods.id, payments.periodId))
      .where(and(eq(payments.memberId, memberId), eq(feePeriods.year, year)))
      .orderBy(asc(feePeriods.term)),
  ]);
  const map = new Map(paymentRows.map((p) => [p.periodId, p]));
  const today = todayISO();
  return {
    periods: periods.map((period) => {
      const payment = map.get(period.id);
      return {
        period,
        paid: Boolean(payment),
        overdue: !payment && period.dueDate <= today,
        amountCents: payment?.amountCents ?? period.amountCents,
        paidAt: payment?.paidAt ?? null,
        method: payment?.method ?? null,
        paymentId: payment?.id ?? null,
      };
    }),
    paidTotal: paymentRows.reduce((sum, p) => sum + p.amountCents, 0),
    paidCount: paymentRows.length,
  };
}

export async function listLedger(limit = 300) {
  return db
    .select({
      id: ledger.id,
      occurredAt: ledger.occurredAt,
      type: ledger.type,
      category: ledger.category,
      concept: ledger.concept,
      amountCents: ledger.amountCents,
      source: ledger.source,
      memberId: ledger.memberId,
      memberName: sql<string | null>`concat(${members.firstName}, ' ', ${members.lastName})`,
      activityId: ledger.activityId,
      activityName: activities.name,
    })
    .from(ledger)
    .leftJoin(members, eq(members.id, ledger.memberId))
    .leftJoin(activities, eq(activities.id, ledger.activityId))
    .orderBy(desc(ledger.occurredAt), desc(ledger.id))
    .limit(limit);
}

export async function listActivities() {
  return db.select().from(activities).orderBy(desc(activities.startsAt), desc(activities.id));
}

export async function getActivity(id: number) {
  const activity = (
    await db.select().from(activities).where(eq(activities.id, id)).limit(1)
  )[0];
  if (!activity) return null;
  const txns = await db
    .select()
    .from(activityTxns)
    .where(eq(activityTxns.activityId, id))
    .orderBy(asc(activityTxns.occurredAt), asc(activityTxns.id));
  return { activity, txns };
}

export async function listUsers() {
  return db
    .select({
      id: users.id,
      username: users.username,
      role: users.role,
      memberId: users.memberId,
      createdAt: users.createdAt,
      memberName: sql<string | null>`concat(${members.firstName}, ' ', ${members.lastName})`,
    })
    .from(users)
    .leftJoin(members, eq(members.id, users.memberId))
    .orderBy(asc(users.username));
}

/** Resumen de cuotas por socio para el año dado (morosidad) */
export async function getYearQuotaSummary(year: number) {
  const { periods, rows } = await getQuotaMatrix(year);
  const { year: cy, term: ct } = currentTerm();
  const today = todayISO();
  const collected = rows.reduce((sum, r) => sum + r.paidTotal, 0);
  const expected = periods
    .filter((p) => p.dueDate <= today)
    .reduce((sum, p) => sum + p.amountCents, 0) * rows.filter((r) => r.member.status === "activo").length;
  return {
    periods,
    rows,
    collected,
    expected,
    currentYear: cy,
    currentTerm: ct,
    activeCount: rows.filter((r) => r.member.status === "activo").length,
  };
}

export async function getRecentLedgerForRange(days = 30) {
  const from = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  return db
    .select({
      id: ledger.id,
      occurredAt: ledger.occurredAt,
      type: ledger.type,
      category: ledger.category,
      concept: ledger.concept,
      amountCents: ledger.amountCents,
      source: ledger.source,
      memberId: ledger.memberId,
      memberName: sql<string | null>`concat(${members.firstName}, ' ', ${members.lastName})`,
      activityId: ledger.activityId,
      activityName: activities.name,
    })
    .from(ledger)
    .leftJoin(members, eq(members.id, ledger.memberId))
    .leftJoin(activities, eq(activities.id, ledger.activityId))
    .where(and(gte(ledger.occurredAt, from), lte(ledger.occurredAt, todayISO())))
    .orderBy(desc(ledger.occurredAt), desc(ledger.id))
    .limit(50);
}
