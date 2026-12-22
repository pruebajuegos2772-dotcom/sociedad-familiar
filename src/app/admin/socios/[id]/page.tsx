import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import {
  deleteMemberAction,
  saveMemberAction,
  removePaymentAction,
} from "@/lib/actions";
import { getMemberPaymentHistory } from "@/lib/queries";
import { formatDate, formatMoney } from "@/lib/money";
import { Card, Empty, Field, Stat, inputClass, Badge } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { currentTerm } from "@/lib/periods";

export const dynamic = "force-dynamic";

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const memberId = Number(id);
  if (!Number.isFinite(memberId)) notFound();

  const member = (
    await db.select().from(members).where(eq(members.id, memberId)).limit(1)
  )[0];
  if (!member) notFound();

  const year = new Date().getFullYear();
  const history = await getMemberPaymentHistory(memberId, year);
  const paidCount = history.paidCount;
  const pending = history.periods.filter((p) => p.overdue).length;
  const { year: cy, term: ct } = currentTerm();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/socios"
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            ← Volver a socios
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {member.firstName} {member.lastName}
          </h1>
          <p className="text-sm text-slate-500">
            Socio nº {member.shareNumber ?? "—"} · ingresó el {formatDate(member.joinedAt)}
          </p>
        </div>
        <Badge tone={member.status === "activo" ? "emerald" : "red"}>
          {member.status === "activo" ? "Activo" : "Inactivo"}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label={`Cuotas pagadas ${year}`}
          value={`${paidCount} / ${history.periods.length}`}
          hint={formatMoney(history.paidTotal)}
          tone="emerald"
          icon="✅"
        />
        <Stat
          label="Quincenas vencidas sin pago"
          value={pending}
          tone={pending ? "amber" : "emerald"}
          icon="⚠️"
        />
        <Stat
          label="Quincena actual"
          value={`#${ct}`}
          hint={`Año ${cy}`}
          tone="sky"
          icon="🗓️"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Ficha del socio" subtitle="Actualiza los datos del miembro">
          <ActionForm action={saveMemberAction} submitLabel="Guardar cambios">
            <input type="hidden" name="id" value={member.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nombres">
                <input name="firstName" defaultValue={member.firstName} className={inputClass} required />
              </Field>
              <Field label="Apellidos">
                <input name="lastName" defaultValue={member.lastName} className={inputClass} required />
              </Field>
              <Field label="Carnet / DNI">
                <input name="docId" defaultValue={member.docId ?? ""} className={inputClass} />
              </Field>
              <Field label="Nº de socio">
                <input
                  name="shareNumber"
                  type="number"
                  min={1}
                  defaultValue={member.shareNumber ?? ""}
                  className={inputClass}
                />
              </Field>
              <Field label="Teléfono">
                <input name="phone" defaultValue={member.phone ?? ""} className={inputClass} />
              </Field>
              <Field label="Correo">
                <input name="email" type="email" defaultValue={member.email ?? ""} className={inputClass} />
              </Field>
              <Field label="Fecha de ingreso">
                <input
                  name="joinedAt"
                  type="date"
                  defaultValue={member.joinedAt}
                  className={inputClass}
                />
              </Field>
              <Field label="Estado">
                <select name="status" defaultValue={member.status} className={inputClass}>
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              </Field>
            </div>
            <Field label="Observaciones">
              <textarea name="notes" rows={3} defaultValue={member.notes ?? ""} className={inputClass} />
            </Field>
          </ActionForm>

          <div className="mt-8 border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-rose-700">Zona de riesgo</h3>
            <p className="mt-1 text-xs text-slate-500">
              Eliminar el socio borra también su historial de pagos de cuotas.
            </p>
            <form action={deleteMemberAction} className="mt-3">
              <input type="hidden" name="id" value={member.id} />
              <SubmitButton
                variant="danger"
                confirm={`¿Eliminar a ${member.firstName} ${member.lastName}? Esta acción no se puede deshacer.`}
              >
                Eliminar socio
              </SubmitButton>
            </form>
          </div>
        </Card>

        <Card
          title={`Cuotas quincenales ${year}`}
          subtitle="Historial de pagos del socio"
          padded={false}
        >
          {history.periods.length === 0 ? (
            <div className="p-5">
              <Empty>
                No hay quincenas generadas para el año {year}. Créalas en Configuración.
              </Empty>
            </div>
          ) : (
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Quincena</th>
                    <th className="px-4 py-3">Vence</th>
                    <th className="px-4 py-3 text-right">Monto</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.periods.map((row) => (
                    <tr key={row.period.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <span className="text-slate-500">#{row.period.term}</span>{" "}
                        {row.period.label}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(row.period.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-900">
                        {formatMoney(row.amountCents)}
                      </td>
                      <td className="px-4 py-3">
                        {row.paid ? (
                          <Badge tone="emerald">Pagada {formatDate(row.paidAt)}</Badge>
                        ) : row.overdue ? (
                          <Badge tone="red">Pendiente</Badge>
                        ) : (
                          <Badge tone="slate">Por vencer</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.paymentId && (
                          <form action={removePaymentAction}>
                            <input type="hidden" name="id" value={row.paymentId} />
                            <SubmitButton variant="ghost" confirm="¿Anular este pago?">
                              Anular
                            </SubmitButton>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
