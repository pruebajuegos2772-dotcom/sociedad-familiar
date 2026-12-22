import Link from "next/link";
import { getQuotaMatrix, getMemberPaymentHistory, listYears } from "@/lib/queries";
import { requireUser } from "@/lib/auth";
import { formatDate, formatMoney } from "@/lib/money";
import { Badge, Card, Empty, Stat } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PortalFeesPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const now = new Date();
  const years = await listYears();
  const year = Number(params.year) || now.getFullYear();

  const [matrix, history] = await Promise.all([
    getQuotaMatrix(year),
    user.memberId ? getMemberPaymentHistory(user.memberId, year) : Promise.resolve(null),
  ]);

  const collected = matrix.rows.reduce((sum, r) => sum + r.paidTotal, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Cuotas quincenales {year}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Estado de las cuotas de todos los socios y tu situación personal.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <Link
              key={y}
              href={`/portal/cuotas?year=${y}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold shadow-sm transition ${
                y === year
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {y}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label={`Mis cuotas pagadas ${year}`}
          value={history ? `${history.paidCount} / ${history.periods.length}` : "—"}
          tone="emerald"
          icon="✅"
        />
        <Stat
          label="Total aportado"
          value={history ? formatMoney(history.paidTotal) : "—"}
          tone="sky"
          icon="💵"
        />
        <Stat
          label="Aportado por la sociedad"
          value={formatMoney(collected)}
          hint={`Total del año ${year}`}
          tone="violet"
          icon="📊"
        />
      </div>

      <Card title="Mi historial de cuotas" padded={false}>
        {!history ? (
          <div className="p-5">
            <Empty>
              Tu usuario no está vinculado a un socio registrado. Solicita a un
              administrador que lo vincule.
            </Empty>
          </div>
        ) : history.periods.length === 0 ? (
          <div className="p-5">
            <Empty>No hay quincenas generadas para el año {year}.</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Nº</th>
                  <th className="px-5 py-3">Quincena</th>
                  <th className="px-5 py-3">Vence</th>
                  <th className="px-5 py-3 text-right">Monto</th>
                  <th className="px-5 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.periods.map((row) => (
                  <tr key={row.period.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-slate-500">#{row.period.term}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">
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
                        <Badge tone="emerald">Pagada el {formatDate(row.paidAt)}</Badge>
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

      <Card
        title="Estado del grupo"
        subtitle="Vista resumida de la planilla de pagos"
        padded={false}
      >
        {matrix.periods.length === 0 ? (
          <div className="p-5">
            <Empty>No hay quincenas generadas.</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs text-slate-500">
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-left font-semibold uppercase tracking-wide">
                    Socio
                  </th>
                  {matrix.periods.map((period) => (
                    <th
                      key={period.id}
                      className="px-1 py-2 text-center font-semibold"
                      title={period.label}
                    >
                      {period.term}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matrix.rows.map(({ member, cells }) => (
                  <tr key={member.id} className="hover:bg-slate-50/60">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2 text-slate-800">
                      {member.lastName}, {member.firstName}
                    </td>
                    {cells.map((cell) => (
                      <td key={cell.periodId} className="px-1 py-1 text-center">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-semibold ${
                            cell.paid
                              ? "bg-emerald-500 text-white"
                              : cell.overdue
                                ? "bg-rose-100 text-rose-600"
                                : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {cell.paid ? "✓" : cell.overdue ? "!" : "·"}
                        </span>
                      </td>
                    ))}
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
