import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addActivityTxnAction,
  closeActivityStateAction,
  deleteActivityAction,
  deleteActivityTxnAction,
  releaseFloatAction,
  reopenActivityAction,
  saveActivityAction,
} from "@/lib/actions";
import { getActivity } from "@/lib/queries";
import { formatDate, formatMoney, todayISO } from "@/lib/money";
import {
  activityKindLabel,
  Badge,
  Card,
  Empty,
  Field,
  Stat,
  inputClass,
  statusLabels,
  statusTone,
} from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export const dynamic = "force-dynamic";

export default async function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const activityId = Number(id);
  if (!Number.isFinite(activityId)) notFound();
  const data = await getActivity(activityId);
  if (!data) notFound();

  const { activity, txns } = data;
  const pending =
    activity.floatCents + activity.incomeCents - activity.expenseCents;
  const closed = activity.status === "cerrada";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/actividades"
          className="text-sm font-medium text-emerald-700 hover:underline"
        >
          ← Volver a actividades
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900">{activity.name}</h1>
          <Badge tone={statusTone(activity.status)}>
            {statusLabels[activity.status] ?? activity.status}
          </Badge>
          <Badge tone="slate">{activityKindLabel(activity.kind)}</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {formatDate(activity.startsAt)}
          {activity.location ? ` · ${activity.location}` : ""}
          {activity.responsible ? ` · Responsable: ${activity.responsible}` : ""}
          {closed && activity.closedAt
            ? ` · Cerrada el ${formatDate(activity.closedAt)}`
            : ""}
        </p>
        {activity.description && (
          <p className="mt-2 max-w-3xl text-sm text-slate-600">{activity.description}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          label="Fondo entregado"
          value={formatMoney(activity.floatCents)}
          hint={activity.floatReleased ? "Salida registrada en caja" : "Aún no sale de caja"}
          tone={activity.floatReleased ? "slate" : "amber"}
          icon="📤"
        />
        <Stat label="Recaudado" value={formatMoney(activity.incomeCents)} tone="emerald" icon="💵" />
        <Stat label="Gastos" value={formatMoney(activity.expenseCents)} tone="red" icon="🧾" />
        <Stat
          label="Efectivo a rendir"
          value={formatMoney(pending)}
          hint="Fondo + recaudado − gastos"
          tone="sky"
          icon="🧮"
        />
        <Stat
          label="Repuesto a caja"
          value={formatMoney(activity.cashReturnedCents)}
          tone={activity.cashReturnedCents >= pending ? "emerald" : "amber"}
          icon="📥"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card
            title="Movimientos de la actividad"
            subtitle="Todo lo que entró y salió durante la actividad"
            padded={false}
          >
            {txns.length === 0 ? (
              <div className="p-5">
                <Empty>No hay movimientos registrados en esta actividad.</Empty>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Concepto</th>
                      <th className="px-4 py-3">Tipo</th>
                      <th className="px-4 py-3 text-right">Monto</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {txns.map((txn) => (
                      <tr key={txn.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDate(txn.occurredAt)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{txn.concept}</p>
                          {txn.note && <p className="text-xs text-slate-500">{txn.note}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={txn.type === "ingreso" ? "emerald" : "red"}>
                            {txn.type === "ingreso" ? "Ingreso" : "Gasto"}
                          </Badge>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                            txn.type === "ingreso" ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {txn.type === "ingreso" ? "+" : "−"}
                          {formatMoney(txn.amountCents)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!closed && (
                            <form action={deleteActivityTxnAction}>
                              <input type="hidden" name="id" value={txn.id} />
                              <SubmitButton variant="ghost" confirm="¿Eliminar el movimiento?">
                                Eliminar
                              </SubmitButton>
                            </form>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 text-sm font-semibold text-slate-900">
                    <tr>
                      <td className="px-4 py-3" colSpan={3}>
                        Efectivo que debe volver a la caja
                      </td>
                      <td className="px-4 py-3 text-right">{formatMoney(pending)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>

          <Card title="Ficha de la actividad" subtitle="Edita los datos generales">
            <ActionForm action={saveActivityAction} submitLabel="Guardar cambios">
              <input type="hidden" name="id" value={activity.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nombre">
                  <input name="name" defaultValue={activity.name} className={inputClass} required />
                </Field>
                <Field label="Tipo">
                  <select name="kind" defaultValue={activity.kind} className={inputClass}>
                    <option value="bingo">Bingo</option>
                    <option value="venta">Venta de comida / refrescos</option>
                    <option value="rifas">Rifa</option>
                    <option value="kermesse">Kermesse / juego</option>
                    <option value="recaudacion">Recaudación general</option>
                    <option value="otro">Otro</option>
                  </select>
                </Field>
                <Field label="Fecha">
                  <input
                    name="startsAt"
                    type="date"
                    defaultValue={new Date(activity.startsAt).toISOString().slice(0, 10)}
                    className={inputClass}
                  />
                </Field>
                <Field label="Fondo entregado por la caja">
                  <input
                    name="floatAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={(activity.floatCents / 100).toFixed(2)}
                    className={inputClass}
                  />
                </Field>
                <Field label="Lugar">
                  <input name="location" defaultValue={activity.location ?? ""} className={inputClass} />
                </Field>
                <Field label="Responsable">
                  <input
                    name="responsible"
                    defaultValue={activity.responsible ?? ""}
                    className={inputClass}
                  />
                </Field>
              </div>
              <Field label="Descripción">
                <textarea
                  name="description"
                  rows={3}
                  defaultValue={activity.description ?? ""}
                  className={inputClass}
                />
              </Field>
            </ActionForm>
            <div className="mt-8 border-t border-slate-200 pt-5">
              <h3 className="text-sm font-semibold text-rose-700">Zona de riesgo</h3>
              <p className="mt-1 text-xs text-slate-500">
                Eliminar la actividad borra también sus movimientos.
              </p>
              <form action={deleteActivityAction} className="mt-3">
                <input type="hidden" name="id" value={activity.id} />
                <SubmitButton variant="danger" confirm="¿Eliminar esta actividad?">
                  Eliminar actividad
                </SubmitButton>
              </form>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Registrar movimiento" subtitle="Ingreso o gasto durante la actividad">
            {closed ? (
              <Empty>La actividad está cerrada. Reábrela para agregar movimientos.</Empty>
            ) : (
              <ActionForm
                action={addActivityTxnAction}
                submitLabel="Agregar movimiento"
                resetOnSuccess
              >
                <input type="hidden" name="activityId" value={activity.id} />
                <div className="space-y-3">
                  <Field label="Tipo">
                    <select name="type" className={inputClass}>
                      <option value="ingreso">Ingreso (venta, recaudación)</option>
                      <option value="gasto">Gasto (compras, premios)</option>
                    </select>
                  </Field>
                  <Field label="Concepto">
                    <input
                      name="concept"
                      className={inputClass}
                      placeholder="Ej. venta de refrescos"
                      required
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Monto">
                      <input name="amount" type="number" step="0.01" min="0" className={inputClass} required />
                    </Field>
                    <Field label="Fecha">
                      <input name="occurredAt" type="date" defaultValue={todayISO()} className={inputClass} />
                    </Field>
                  </div>
                  <Field label="Nota">
                    <input name="note" className={inputClass} />
                  </Field>
                </div>
              </ActionForm>
            )}
          </Card>

          <Card title="Cierre y reposición" subtitle="Devolución del efectivo a la caja social">
            <div className="space-y-4">
              {!activity.floatReleased && activity.floatCents > 0 && (
                <form action={releaseFloatAction}>
                  <input type="hidden" name="id" value={activity.id} />
                  <SubmitButton variant="soft" className="w-full">
                    Registrar salida del fondo ({formatMoney(activity.floatCents)})
                  </SubmitButton>
                  <p className="mt-2 text-xs text-slate-500">
                    Registra como gasto en la caja la entrega del fondo inicial.
                  </p>
                </form>
              )}

              {closed ? (
                <form action={reopenActivityAction}>
                  <input type="hidden" name="id" value={activity.id} />
                  <SubmitButton variant="ghost" className="w-full">
                    Reabrir actividad
                  </SubmitButton>
                  <p className="mt-2 text-xs text-slate-500">
                    Al reabrir se eliminan los asientos de caja de esta actividad para
                    volver a registrarlos al cerrar.
                  </p>
                </form>
              ) : (
                <ActionForm
                  action={closeActivityStateAction}
                  submitLabel="Cerrar y reponer caja"
                  variant="primary"
                >
                  <input type="hidden" name="id" value={activity.id} />
                  <Field
                    label="Efectivo devuelto a la caja"
                    hint={`Sugerido según los movimientos: ${formatMoney(pending)}`}
                  >
                    <input
                      name="cashReturned"
                      type="number"
                      step="0.01"
                      min="0"
                      defaultValue={(pending / 100).toFixed(2)}
                      className={inputClass}
                    />
                  </Field>
                </ActionForm>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
