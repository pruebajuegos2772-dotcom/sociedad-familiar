import { deleteLedgerEntryAction, saveLedgerEntryAction } from "@/lib/actions";
import {
  getCashSummary,
  getMonthlySummary,
  listActivities,
  listLedger,
  listMembers,
} from "@/lib/queries";
import { formatDate, formatMoney, todayISO } from "@/lib/money";
import { Badge, Card, Empty, Field, Stat, inputClass } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  "cuotas",
  "actividad",
  "donacion",
  "mantenimiento",
  "insumos",
  "emergencia",
  "banco",
  "otros",
];

export default async function CashPage() {
  const [cash, monthly, entries, members, activities] = await Promise.all([
    getCashSummary(),
    getMonthlySummary(),
    listLedger(400),
    listMembers(true),
    listActivities(),
  ]);

  const last = monthly[monthly.length - 1];
  const maxBar = Math.max(1, ...monthly.map((m) => Math.max(m.income, m.expense)));

  type LedgerRow = (typeof entries)[number] & { balance: number };
  const chronologicalWithBalance: LedgerRow[] = [];
  [...entries]
    .reverse()
    .reduce((running, entry) => {
      const delta = entry.type === "ingreso" ? entry.amountCents : -entry.amountCents;
      const balance = running + delta;
      chronologicalWithBalance.push({ ...entry, balance });
      return balance;
    }, 0);
  const withBalance = chronologicalWithBalance.reverse();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Caja social</h1>
        <p className="mt-1 text-sm text-slate-500">
          Todos los ingresos y gastos de la sociedad, incluidas las cuotas y las
          actividades.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Saldo actual"
          value={formatMoney(cash.balance)}
          tone={cash.balance >= 0 ? "emerald" : "red"}
          icon="💰"
        />
        <Stat label="Ingresos totales" value={formatMoney(cash.income)} tone="sky" icon="⬆️" />
        <Stat label="Gastos totales" value={formatMoney(cash.expense)} tone="red" icon="⬇️" />
        <Stat
          label="Último mes"
          value={last ? formatMoney(last.income - last.expense) : formatMoney(0)}
          hint={last ? last.month : "sin datos"}
          tone="violet"
          icon="📅"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card
          title="Registrar movimiento"
          subtitle="Anota un ingreso o gasto de la caja"
        >
          <ActionForm action={saveLedgerEntryAction} submitLabel="Guardar movimiento" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tipo">
                <select name="type" className={inputClass}>
                  <option value="ingreso">Ingreso (+)</option>
                  <option value="gasto">Gasto (−)</option>
                </select>
              </Field>
              <Field label="Fecha">
                <input name="occurredAt" type="date" defaultValue={todayISO()} className={inputClass} />
              </Field>
              <Field label="Categoría">
                <select name="category" className={inputClass}>
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Monto">
                <input name="amount" type="number" step="0.01" min="0" className={inputClass} required />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Concepto">
                  <input
                    name="concept"
                    className={inputClass}
                    placeholder="Ej. compra de premios para el bingo"
                    required
                  />
                </Field>
              </div>
              <Field label="Socio relacionado">
                <select name="memberId" className={inputClass}>
                  <option value="">—</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.firstName} {member.lastName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Actividad relacionada">
                <select name="activityId" className={inputClass}>
                  <option value="">—</option>
                  {activities.map((activity) => (
                    <option key={activity.id} value={activity.id}>
                      {activity.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </ActionForm>
        </Card>

        <Card
          title="Resumen por mes"
          subtitle="Ingresos y gastos registrados"
          className="xl:col-span-2"
        >
          {monthly.length === 0 ? (
            <Empty>Aún no hay movimientos.</Empty>
          ) : (
            <ul className="space-y-3">
              {monthly.slice(-10).map((month) => (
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
      </div>

      <Card title="Libro de caja" subtitle={`${entries.length} movimientos`} padded={false}>
        {entries.length === 0 ? (
          <div className="p-5">
            <Empty>No hay movimientos registrados.</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Concepto</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Origen</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                  <th className="px-4 py-3 text-right">Saldo</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {withBalance.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDate(entry.occurredAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{entry.concept}</p>
                      {entry.memberName && (
                        <p className="text-xs text-slate-500">Socio: {entry.memberName}</p>
                      )}
                      {entry.activityName && (
                        <p className="text-xs text-slate-500">Actividad: {entry.activityName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{entry.category}</td>
                    <td className="px-4 py-3">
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
                      className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                        entry.type === "ingreso" ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {entry.type === "ingreso" ? "+" : "−"}
                      {formatMoney(entry.amountCents)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-500">
                      {formatMoney(entry.balance)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={deleteLedgerEntryAction}>
                        <input type="hidden" name="id" value={entry.id} />
                        <SubmitButton
                          variant="ghost"
                          confirm="¿Eliminar este movimiento de la caja?"
                        >
                          Eliminar
                        </SubmitButton>
                      </form>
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
