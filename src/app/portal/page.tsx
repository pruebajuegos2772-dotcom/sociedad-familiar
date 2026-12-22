import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import {
  getCashSummary,
  getMemberPaymentHistory,
  getMonthlySummary,
  listActivities,
  listLedger,
} from "@/lib/queries";
import { requireUser } from "@/lib/auth";
import { currentTerm, termLabel } from "@/lib/periods";
import { formatDate, formatMoney } from "@/lib/money";
import { activityKindLabel, Badge, Card, Empty, Stat, statusLabels, statusTone } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PortalHomePage() {
  const user = await requireUser();
  const year = new Date().getFullYear();

  let memberRow = null;
  if (user.memberId) {
    memberRow = (
      await db.select().from(members).where(eq(members.id, user.memberId)).limit(1)
    )[0];
  }

  const [cash, activities, entries, monthly] = await Promise.all([
    getCashSummary(),
    listActivities(),
    listLedger(12),
    getMonthlySummary(),
  ]);

  const history = user.memberId
    ? await getMemberPaymentHistory(user.memberId, year)
    : null;

  const pending = history
    ? history.periods.filter((p) => p.overdue)
    : [];
  const nextActivities = activities
    .filter((a) => a.status !== "cerrada")
    .slice(0, 3);
  const { term } = currentTerm();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Hola, {user.displayName} 👋
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Estado de la sociedad familiar al {formatDate(new Date())} · quincena
          vigente: {termLabel(term)}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Saldo en caja"
          value={formatMoney(cash.balance)}
          hint={`Ingresos ${formatMoney(cash.income)} · Gastos ${formatMoney(cash.expense)}`}
          tone={cash.balance >= 0 ? "emerald" : "red"}
          icon="💰"
        />
        <Stat
          label={`Mis cuotas ${year}`}
          value={history ? `${history.paidCount} / ${history.periods.length}` : "—"}
          hint={history ? formatMoney(history.paidTotal) : undefined}
          tone="sky"
          icon="✅"
        />
        <Stat
          label="Cuotas pendientes"
          value={pending.length}
          hint={
            pending.length
              ? `Vencidas desde ${formatDate(pending[0].period.dueDate)}`
              : "Todo al día"
          }
          tone={pending.length ? "amber" : "emerald"}
          icon="⏳"
        />
        <Stat
          label="Actividades abiertas"
          value={activities.filter((a) => a.status !== "cerrada").length}
          tone="violet"
          icon="🎉"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Estado de mi cuenta"
          subtitle={
            memberRow
              ? `Socio nº ${memberRow.shareNumber ?? "—"} · desde ${formatDate(memberRow.joinedAt)}`
              : "Cuenta sin socio vinculado"
          }
          className="lg:col-span-2"
          padded={false}
          actions={
            <Link
              href="/portal/cuotas"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Ver detalle →
            </Link>
          }
        >
          {!history ? (
            <div className="p-5">
              <Empty>
                Tu usuario no está vinculado a un socio. Pide a un administrador que
                lo vincule.
              </Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Quincena</th>
                    <th className="px-5 py-3">Vence</th>
                    <th className="px-5 py-3 text-right">Monto</th>
                    <th className="px-5 py-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.periods.map((row) => (
                    <tr key={row.period.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <span className="text-slate-500">#{row.period.term}</span>{" "}
                        {row.period.label}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {formatDate(row.period.dueDate)}
                      </td>
                      <td className="px-5 py-3 text-right text-slate-900">
                        {formatMoney(row.amountCents)}
                      </td>
                      <td className="px-5 py-3">
                        {row.paid ? (
                          <Badge tone="emerald">Pagada</Badge>
                        ) : row.overdue ? (
                          <Badge tone="red">Pendiente</Badge>
                        ) : (
                          <Badge tone="slate">Por vencer</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Próximas actividades" padded={false}>
          {nextActivities.length === 0 ? (
            <div className="p-5">
              <Empty>No hay actividades programadas.</Empty>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {nextActivities.map((activity) => (
                <li key={activity.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900">{activity.name}</p>
                    <Badge tone={statusTone(activity.status)}>
                      {statusLabels[activity.status] ?? activity.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(activity.startsAt)} · {activityKindLabel(activity.kind)}
                    {activity.location ? ` · ${activity.location}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Movimientos recientes"
          subtitle="Últimos ingresos y gastos de la sociedad"
          className="lg:col-span-2"
          padded={false}
          actions={
            <Link
              href="/portal/caja"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Ver caja →
            </Link>
          }
        >
          {entries.length === 0 ? (
            <div className="p-5">
              <Empty>No hay movimientos todavía.</Empty>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {entry.concept}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(entry.occurredAt)} · {entry.category}
                    </p>
                  </div>
                  <p
                    className={`whitespace-nowrap text-sm font-semibold ${
                      entry.type === "ingreso" ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {entry.type === "ingreso" ? "+" : "−"}
                    {formatMoney(entry.amountCents)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Caja por mes" subtitle="Resumen de los últimos meses">
          {monthly.length === 0 ? (
            <Empty>Sin datos.</Empty>
          ) : (
            <ul className="space-y-2 text-sm">
              {monthly.slice(-6).map((month) => (
                <li key={month.month} className="flex items-center justify-between">
                  <span className="text-slate-600">{month.month}</span>
                  <span
                    className={
                      month.income - month.expense >= 0
                        ? "font-semibold text-emerald-700"
                        : "font-semibold text-rose-700"
                    }
                  >
                    {formatMoney(month.income - month.expense)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
