import { getCashSummary, getMonthlySummary, listLedger } from "@/lib/queries";
import { formatDate, formatMoney } from "@/lib/money";
import { Badge, Card, Empty, Stat } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PortalCashPage() {
  const [cash, monthly, entries] = await Promise.all([
    getCashSummary(),
    getMonthlySummary(),
    listLedger(200),
  ]);
  const maxBar = Math.max(1, ...monthly.map((m) => Math.max(m.income, m.expense)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Caja social</h1>
        <p className="mt-1 text-sm text-slate-500">
          Transparencia total: consulta todos los ingresos y gastos de la sociedad.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Saldo actual"
          value={formatMoney(cash.balance)}
          tone={cash.balance >= 0 ? "emerald" : "red"}
          icon="💰"
        />
        <Stat label="Ingresos totales" value={formatMoney(cash.income)} tone="sky" icon="⬆️" />
        <Stat label="Gastos totales" value={formatMoney(cash.expense)} tone="red" icon="⬇️" />
      </div>

      <Card title="Evolución mensual" subtitle="Ingresos y gastos por mes">
        {monthly.length === 0 ? (
          <Empty>Sin movimientos registrados.</Empty>
        ) : (
          <ul className="space-y-3">
            {monthly.map((month) => (
              <li key={month.month}>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{month.month}</span>
                  <span>
                    <span className="text-emerald-600">+{formatMoney(month.income)}</span>{" "}
                    / <span className="text-rose-600">−{formatMoney(month.expense)}</span>
                  </span>
                </div>
                <div className="flex h-2.5 gap-1">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${(month.income / maxBar) * 100}%` }}
                  />
                  <div
                    className="h-full rounded-full bg-rose-400"
                    style={{ width: `${(month.expense / maxBar) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Movimientos" subtitle={`${entries.length} registros`} padded={false}>
        {entries.length === 0 ? (
          <div className="p-5">
            <Empty>No hay movimientos registrados.</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Concepto</th>
                  <th className="px-5 py-3">Categoría</th>
                  <th className="px-5 py-3">Origen</th>
                  <th className="px-5 py-3 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {formatDate(entry.occurredAt)}
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{entry.concept}</p>
                      {entry.activityName && (
                        <p className="text-xs text-slate-500">
                          Actividad: {entry.activityName}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{entry.category}</td>
                    <td className="px-5 py-3">
                      <Badge
                        tone={
                          entry.source === "cuota"
                            ? "sky"
                            : entry.source === "actividad"
                              ? "violet"
                              : "slate"
                        }
                      >
                        {entry.source}
                      </Badge>
                    </td>
                    <td
                      className={`whitespace-nowrap px-5 py-3 text-right font-semibold ${
                        entry.type === "ingreso" ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {entry.type === "ingreso" ? "+" : "−"}
                      {formatMoney(entry.amountCents)}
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
