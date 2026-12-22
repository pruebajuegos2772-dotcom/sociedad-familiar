import Link from "next/link";
import { registerPaymentStateAction, togglePaymentAction } from "@/lib/actions";
import { getQuotaMatrix, listYears } from "@/lib/queries";
import { currentTerm } from "@/lib/periods";
import { formatDate, formatMoney, todayISO } from "@/lib/money";
import { Badge, Card, Empty, Field, Stat, inputClass } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export const dynamic = "force-dynamic";

export default async function FeesPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year: yearParam } = await searchParams;
  const now = new Date();
  const years = await listYears();
  const year = Number(yearParam) || now.getFullYear();
  const { periods, rows } = await getQuotaMatrix(year);
  const { term: currentTermNumber } = currentTerm(now);

  const collected = rows.reduce((sum, r) => sum + r.paidTotal, 0);
  const activeRows = rows.filter((r) => r.member.status === "activo");
  const dueNow = periods
    .filter((p) => p.dueDate <= todayISO())
    .reduce((sum, p) => sum + p.amountCents, 0);
  const expected = dueNow * activeRows.length;
  const pendingCount = activeRows.reduce(
    (sum, r) => sum + r.cells.filter((c) => c.overdue && !c.paid).length,
    0,
  );
  const currentPeriod = periods.find((p) => p.term === currentTermNumber);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Cuotas quincenales {year}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Haz clic en una casilla para marcar el pago de la quincena (o para
            desmarcarlo).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <Link
              key={y}
              href={`/admin/cuotas?year=${y}`}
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Recaudado" value={formatMoney(collected)} tone="emerald" icon="💵" />
        <Stat
          label="Esperado a la fecha"
          value={formatMoney(expected)}
          hint={`${activeRows.length} socios activos`}
          tone="sky"
          icon="📈"
        />
        <Stat
          label="Saldo de cuotas"
          value={formatMoney(collected - expected)}
          tone={collected - expected >= 0 ? "emerald" : "amber"}
          icon="⚖️"
        />
        <Stat
          label="Quincenas sin pagar"
          value={pendingCount}
          tone={pendingCount ? "amber" : "emerald"}
          icon="⏳"
        />
      </div>

      <Card
        title="Planilla de pagos"
        subtitle={
          currentPeriod
            ? `Quincena actual: #${currentPeriod.term} · ${currentPeriod.label} · vence el ${formatDate(currentPeriod.dueDate)}`
            : `No hay quincenas generadas para ${year}`
        }
        padded={false}
      >
        {periods.length === 0 ? (
          <div className="p-5">
            <Empty>
              No hay quincenas generadas para {year}. Ve a Configuración y genera
              las 24 quincenas del año.
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs text-slate-500">
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-left font-semibold uppercase tracking-wide">
                    Socio
                  </th>
                  {periods.map((period) => {
                    const isCurrent =
                      period.year === year && period.term === currentTermNumber;
                    return (
                      <th
                        key={period.id}
                        className={`px-1 py-2 text-center font-semibold ${
                          isCurrent ? "bg-emerald-50 text-emerald-700" : ""
                        }`}
                        title={period.label}
                      >
                        <span className="block">{period.term}</span>
                        <span className="block text-[10px] font-normal">
                          {period.dueDate.slice(5)}
                        </span>
                      </th>
                    );
                  })}
                  <th className="px-4 py-3 text-right font-semibold uppercase tracking-wide">
                    Pagado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ member, cells, paidTotal }) => (
                  <tr key={member.id} className="hover:bg-slate-50/60">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2">
                      <Link
                        href={`/admin/socios/${member.id}`}
                        className="font-medium text-slate-900 hover:text-emerald-700"
                      >
                        {member.lastName}, {member.firstName}
                      </Link>
                      <p className="text-[11px] text-slate-400">
                        {member.status === "activo" ? "Activo" : "Inactivo"}
                      </p>
                    </td>
                    {cells.map((cell) => {
                      const overdue = cell.overdue && !cell.paid;
                      return (
                        <td
                          key={cell.periodId}
                          className="px-1 py-1 text-center"
                          title={`${member.firstName} ${member.lastName} · quincena ${cell.term}${
                            cell.paid ? ` · pagada ${formatDate(cell.paidAt ?? "")}` : ""
                          }`}
                        >
                          <form action={togglePaymentAction}>
                            <input type="hidden" name="memberId" value={member.id} />
                            <input type="hidden" name="periodId" value={cell.periodId} />
                            <input
                              type="hidden"
                              name="amount"
                              value={(cell.amountCents / 100).toFixed(2)}
                            />
                            <SubmitButton
                              className={`h-8 w-9 px-0 py-0 text-[11px] ${
                                cell.paid
                                  ? "bg-emerald-500 text-white hover:bg-emerald-600"
                                  : overdue
                                    ? "bg-rose-100 text-rose-600 hover:bg-rose-200"
                                    : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                              }`}
                            >
                              {cell.paid ? "✓" : overdue ? "!" : "·"}
                            </SubmitButton>
                          </form>
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap px-4 py-2 text-right font-semibold text-slate-900">
                      {formatMoney(paidTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Registrar un pago manual"
          subtitle="Para pagos con monto distinto o con otra fecha"
        >
          {periods.length === 0 || rows.length === 0 ? (
            <Empty>Necesitas socios y quincenas generadas para registrar pagos.</Empty>
          ) : (
            <ActionForm
              action={registerPaymentStateAction}
              submitLabel="Registrar pago"
              resetOnSuccess
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Socio">
                  <select name="memberId" className={inputClass} required>
                    {rows.map(({ member }) => (
                      <option key={member.id} value={member.id}>
                        {member.firstName} {member.lastName}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Quincena">
                  <select name="periodId" className={inputClass} required>
                    {periods.map((period) => (
                      <option key={period.id} value={period.id}>
                        #{period.term} · {period.label} {period.year}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Monto">
                  <input
                    name="amount"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={((currentPeriod?.amountCents ?? periods[0].amountCents) / 100).toFixed(2)}
                    className={inputClass}
                    required
                  />
                </Field>
                <Field label="Fecha de pago">
                  <input
                    name="paidAt"
                    type="date"
                    defaultValue={todayISO()}
                    className={inputClass}
                  />
                </Field>
                <Field label="Forma de pago">
                  <select name="method" className={inputClass}>
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="qr">QR</option>
                    <option value="otro">Otro</option>
                  </select>
                </Field>
              </div>
            </ActionForm>
          )}
        </Card>

        <Card title="Leyenda" subtitle="Cómo leer la planilla">
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-9 items-center justify-center rounded-md bg-emerald-500 text-xs font-semibold text-white">
                ✓
              </span>
              Quincena pagada (clic para anular el pago)
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-9 items-center justify-center rounded-md bg-rose-100 text-xs font-semibold text-rose-600">
                !
              </span>
              Quincena vencida sin pago (clic para marcar como pagada)
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-9 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-400">
                ·
              </span>
              Quincena aún no vencida
            </li>
          </ul>
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
            Cada pago marcado genera automáticamente un ingreso en la caja social
            con el concepto del socio y la quincena correspondiente.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
            <Badge tone="emerald">{rows.length} socios</Badge>
            <Badge tone="sky">{periods.length} quincenas</Badge>
            <Badge tone="amber">{pendingCount} sin pagar</Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}
