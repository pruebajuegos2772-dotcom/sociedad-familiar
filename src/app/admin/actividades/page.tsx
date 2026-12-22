import Link from "next/link";
import { saveActivityAction } from "@/lib/actions";
import { listActivities } from "@/lib/queries";
import { formatDate, formatMoney } from "@/lib/money";
import { activityKindLabel, Badge, Card, Empty, Field, Stat, inputClass, statusLabels, statusTone } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";

export const dynamic = "force-dynamic";

const KINDS = [
  { value: "bingo", label: "Bingo" },
  { value: "venta", label: "Venta de comida / refrescos" },
  { value: "rifas", label: "Rifa" },
  { value: "kermesse", label: "Kermesse / juego" },
  { value: "recaudacion", label: "Recaudación general" },
  { value: "otro", label: "Otro" },
];

export default async function ActivitiesPage() {
  const activities = await listActivities();

  const open = activities.filter((a) => a.status !== "cerrada");
  const closed = activities.filter((a) => a.status === "cerrada");
  const totalReturned = closed.reduce((sum, a) => sum + a.cashReturnedCents, 0);
  const outstanding = open.reduce(
    (sum, a) => sum + a.floatCents + a.incomeCents - a.expenseCents,
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Actividades</h1>
        <p className="mt-1 text-sm text-slate-500">
          Bingos, ventas de refrescos y comida, rifas… controla el dinero que
          sale de la caja y lo que se repone al terminar.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Actividades abiertas" value={open.length} tone="amber" icon="🎉" />
        <Stat label="Actividades cerradas" value={closed.length} tone="slate" icon="✅" />
        <Stat
          label="Dinero por rendir"
          value={formatMoney(outstanding)}
          hint="Fondo + recaudado − gastos de actividades abiertas"
          tone={outstanding > 0 ? "sky" : "emerald"}
          icon="🧾"
        />
        <Stat
          label="Repuesto a la caja"
          value={formatMoney(totalReturned)}
          tone="emerald"
          icon="💰"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Nueva actividad" subtitle="Crea la actividad y define el fondo inicial">
          <ActionForm action={saveActivityAction} submitLabel="Crear actividad" resetOnSuccess>
            <div className="space-y-3">
              <Field label="Nombre">
                <input
                  name="name"
                  className={inputClass}
                  placeholder="Ej. Bingo de diciembre"
                  required
                />
              </Field>
              <Field label="Tipo">
                <select name="kind" className={inputClass}>
                  {KINDS.map((kind) => (
                    <option key={kind.value} value={kind.value}>
                      {kind.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fecha">
                  <input name="startsAt" type="date" className={inputClass} />
                </Field>
                <Field label="Fondo de la caja">
                  <input
                    name="floatAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    className={inputClass}
                    placeholder="0.00"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Lugar">
                  <input name="location" className={inputClass} />
                </Field>
                <Field label="Responsable">
                  <input name="responsible" className={inputClass} />
                </Field>
              </div>
              <Field label="Descripción">
                <textarea name="description" rows={3} className={inputClass} />
              </Field>
            </div>
          </ActionForm>
        </Card>

        <div className="space-y-4 xl:col-span-2">
          {activities.length === 0 ? (
            <Card>
              <Empty>
                Todavía no hay actividades. Crea la primera con el formulario de la
                izquierda.
              </Empty>
            </Card>
          ) : (
            activities.map((activity) => {
              const pending = activity.floatCents + activity.incomeCents - activity.expenseCents;
              return (
                <Card key={activity.id} padded={false}>
                  <div className="flex flex-wrap items-start justify-between gap-3 p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/actividades/${activity.id}`}
                          className="text-base font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          {activity.name}
                        </Link>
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
                        <p className="mt-2 max-w-2xl text-sm text-slate-600">
                          {activity.description}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/admin/actividades/${activity.id}`}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                    >
                      Administrar →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-5">
                    <Cell label="Fondo entregado" value={formatMoney(activity.floatCents)} />
                    <Cell label="Recaudado" value={formatMoney(activity.incomeCents)} tone="text-emerald-700" />
                    <Cell label="Gastos" value={formatMoney(activity.expenseCents)} tone="text-rose-700" />
                    <Cell label="Efectivo a rendir" value={formatMoney(pending)} tone="font-semibold" />
                    <Cell
                      label="Repuesto a caja"
                      value={formatMoney(activity.cashReturnedCents)}
                      tone="font-semibold"
                    />
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function Cell({
  label,
  value,
  tone = "text-slate-900",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="bg-white px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className={`mt-1 text-sm ${tone}`}>{value}</p>
    </div>
  );
}
