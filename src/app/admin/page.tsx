import Link from "next/link";
import {
  getCashSummary,
  getRecentLedgerForRange,
  getYearQuotaSummary,
  listActivities,
} from "@/lib/queries";
import { currentTerm, termLabel } from "@/lib/periods";
import { formatDate, formatMoney } from "@/lib/money";
import { Badge, Card, Empty, Stat, statusLabels, statusTone } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const year = new Date().getFullYear();
  const [cash, quota, ledgerRows, activityRows] = await Promise.all([
    getCashSummary(),
    getYearQuotaSummary(year),
    getRecentLedgerForRange(60),
    listActivities(),
  ]);

  const { collected, expected, rows } = quota;
  const overdueRows = rows
    .filter((row) => row.member.status === "activo")
    .map((row) => ({
      member: row.member,
      pending: row.cells.filter((cell) => cell.overdue && !cell.paid).length,
    }))
    .filter((row) => row.pending > 0)
    .sort((a, b) => b.pending - a.pending);

  const now = new Date();
  const { term } = currentTerm(now);
  const openActivities = activityRows.filter((a) => a.status !== "cerrada");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Panel de control</h1>
          <p className="mt-1 text-sm text-slate-500">
            Resumen general de la sociedad · año {year} · cuota vigente:{" "}
            {termLabel(term)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/cuotas"
            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            Registrar cuota
          </Link>
          <Link
            href="/admin/actividades"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            Nueva actividad
          </Link>
        </div>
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
          label="Cuotas recaudadas (año)"
          value={formatMoney(collected)}
          hint={`Esperado a la fecha: ${formatMoney(expected)}`}
          tone="sky"
          icon="🗓️"
        />
        <Stat
          label="Morosidad"
          value={overdueRows.length}
          hint={`Socios con cuotas pendientes de ${rows.length}`}
          tone={overdueRows.length ? "amber" : "emerald"}
          icon="⚠️"
        />
        <Stat
          label="Actividades abiertas"
          value={openActivities.length}
          hint={`${activityRows.filter((a) => a.status === "cerrada").length} cerradas`}
          tone="violet"
          icon="🎉"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Últimos movimientos de caja"
          subtitle="Ingresos y gastos registrados"
          className="lg:col-span-2"
          actions={
            <Link
              href="/admin/caja"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Ver caja →
            </Link>
          }
          padded={false}
        >
          {ledgerRows.length === 0 ? (
            <div className="p-5">
              <Empty>Aún no hay movimientos registrados en la caja.</Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Fecha</th>
                    <th className="px-5 py-3">Concepto</th>
                    <th className="px-5 py-3">Origen</th>
                    <th className="px-5 py-3 text-right">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerRows.slice(0, 8).map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {formatDate(row.occurredAt)}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{row.concept}</p>
                        <p className="text-xs text-slate-500">
                          {row.category}
                          {row.activityName ? ` · ${row.activityName}` : ""}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={row.source === "cuota" ? "sky" : row.source === "actividad" ? "violet" : "slate"}>
                          {row.source}
                        </Badge>
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-3 text-right font-semibold ${
                          row.type === "ingreso" ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {row.type === "ingreso" ? "+" : "−"}
                        {formatMoney(row.amountCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="Cuotas pendientes"
          subtitle="Socios con quincenas vencidas sin pago"
          padded={false}
        >
          {overdueRows.length === 0 ? (
            <div className="p-5">
              <Empty>¡Excelente! Todos los socios están al día. 🎉</Empty>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {overdueRows.slice(0, 8).map((row) => (
                <li key={row.member.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {row.member.firstName} {row.member.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {row.pending} quincena{row.pending > 1 ? "s" : ""} pendiente
                      {row.pending > 1 ? "s" : ""}
                    </p>
                  </div>
                  <Badge tone="amber">{row.pending}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Actividades" subtitle="Últimas actividades de la sociedad" padded={false}>
        {activityRows.length === 0 ? (
          <div className="p-5">
            <Empty>Todavía no hay actividades registradas.</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Actividad</th>
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Ingresos</th>
                  <th className="px-5 py-3 text-right">Gastos</th>
                  <th className="px-5 py-3 text-right">Repuesto a caja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activityRows.slice(0, 6).map((activity) => (
                  <tr key={activity.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/actividades/${activity.id}`}
                        className="font-medium text-slate-900 hover:text-emerald-700"
                      >
                        {activity.name}
                      </Link>
                      <p className="text-xs text-slate-500">{activity.kind}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {formatDate(activity.startsAt)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={statusTone(activity.status)}>
                        {statusLabels[activity.status] ?? activity.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-emerald-700">
                      {formatMoney(activity.incomeCents)}
                    </td>
                    <td className="px-5 py-3 text-right text-rose-700">
                      {formatMoney(activity.expenseCents)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-900">
                      {formatMoney(activity.cashReturnedCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
