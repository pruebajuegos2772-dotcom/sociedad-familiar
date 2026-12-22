import { desc } from "drizzle-orm";
import { db } from "@/db";
import { activityTxns } from "@/db/schema";
import { listActivities } from "@/lib/queries";
import { formatDate, formatMoney } from "@/lib/money";
import { activityKindLabel, Badge, Card, Empty, Stat, statusLabels, statusTone } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PortalActivitiesPage() {
  const activities = await listActivities();
  const txns = await db.select().from(activityTxns).orderBy(desc(activityTxns.occurredAt));

  const closed = activities.filter((a) => a.status === "cerrada");
  const totalIncome = activities.reduce((sum, a) => sum + a.incomeCents, 0);
  const totalExpense = activities.reduce((sum, a) => sum + a.expenseCents, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Actividades</h1>
        <p className="mt-1 text-sm text-slate-500">
          Bingos, ventas de comida y refrescos, rifas y otras reuniones de la
          sociedad.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Actividades realizadas" value={activities.length} tone="violet" icon="🎉" />
        <Stat label="Total recaudado" value={formatMoney(totalIncome)} tone="emerald" icon="💵" />
        <Stat label="Total de gastos" value={formatMoney(totalExpense)} tone="red" icon="🧾" />
      </div>

      {activities.length === 0 ? (
        <Card>
          <Empty>Todavía no se han registrado actividades.</Empty>
        </Card>
      ) : (
        <div className="space-y-4">
          {activities.map((activity) => {
            const pending =
              activity.floatCents + activity.incomeCents - activity.expenseCents;
            const activityMovements = txns.filter((t) => t.activityId === activity.id);
            const net = activity.incomeCents - activity.expenseCents;
            return (
              <Card key={activity.id} padded={false}>
                <div className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      {activity.name}
                    </h2>
                    <Badge tone={statusTone(activity.status)}>
                      {statusLabels[activity.status] ?? activity.status}
                    </Badge>
                    <Badge tone="slate">{activityKindLabel(activity.kind)}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatDate(activity.startsAt)}
                    {activity.location ? ` · ${activity.location}` : ""}
                    {activity.responsible ? ` · Responsable: ${activity.responsible}` : ""}
                  </p>
                  {activity.description && (
                    <p className="mt-2 max-w-3xl text-sm text-slate-600">
                      {activity.description}
                    </p>
                  )}
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <Mini label="Fondo de la caja" value={formatMoney(activity.floatCents)} />
                    <Mini label="Recaudado" value={formatMoney(activity.incomeCents)} tone="text-emerald-700" />
                    <Mini label="Gastos" value={formatMoney(activity.expenseCents)} tone="text-rose-700" />
                    <Mini
                      label={net >= 0 ? "Beneficio" : "Faltante"}
                      value={formatMoney(net)}
                      tone={net >= 0 ? "text-emerald-700" : "text-rose-700"}
                    />
                    <Mini
                      label="Repuesto a caja"
                      value={formatMoney(
                        activity.status === "cerrada" ? activity.cashReturnedCents : pending,
                      )}
                      tone="font-semibold"
                    />
                  </div>
                </div>
                {activityMovements.length > 0 && (
                  <details className="border-t border-slate-100 px-5 py-3">
                    <summary className="cursor-pointer text-sm font-semibold text-emerald-700">
                      Ver movimientos ({activityMovements.length})
                    </summary>
                    <ul className="mt-3 divide-y divide-slate-100">
                      {activityMovements.map((txn) => (
                        <li
                          key={txn.id}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <div>
                            <p className="font-medium text-slate-900">{txn.concept}</p>
                            <p className="text-xs text-slate-500">
                              {formatDate(txn.occurredAt)} ·{" "}
                              {txn.type === "ingreso" ? "Ingreso" : "Gasto"}
                            </p>
                          </div>
                          <span
                            className={
                              txn.type === "ingreso"
                                ? "font-semibold text-emerald-700"
                                : "font-semibold text-rose-700"
                            }
                          >
                            {txn.type === "ingreso" ? "+" : "−"}
                            {formatMoney(txn.amountCents)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Mini({
  label,
  value,
  tone = "text-slate-900",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className={`mt-1 text-sm ${tone}`}>{value}</p>
    </div>
  );
}
