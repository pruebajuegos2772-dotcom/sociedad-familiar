import Link from "next/link";
import { saveMemberAction, toggleMemberStatusAction } from "@/lib/actions";
import { getQuotaMatrix } from "@/lib/queries";
import { formatDate, formatMoney } from "@/lib/money";
import {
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
import { todayISO } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const year = new Date().getFullYear();
  const { rows } = await getQuotaMatrix(year);

  const active = rows.filter((r) => r.member.status === "activo");
  const collected = rows.reduce((sum, r) => sum + r.paidTotal, 0);
  const pending = active.reduce(
    (sum, r) =>
      sum +
      r.cells
        .filter((c) => c.overdue && !c.paid)
        .reduce((s, c) => s + c.amountCents, 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Socios</h1>
        <p className="mt-1 text-sm text-slate-500">
          Registro de socios de la familia y estado de sus cuotas del año {year}.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Socios activos" value={active.length} tone="emerald" icon="👥" />
        <Stat
          label="Pagado en cuotas (año)"
          value={formatMoney(collected)}
          tone="sky"
          icon="✅"
        />
        <Stat
          label="Cuotas vencidas sin pagar"
          value={formatMoney(pending)}
          tone={pending > 0 ? "amber" : "emerald"}
          icon="⚠️"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card
          title="Agregar socio"
          subtitle="Registra un nuevo miembro de la sociedad"
          className="xl:col-span-1"
        >
          <ActionForm action={saveMemberAction} submitLabel="Guardar socio" resetOnSuccess>
            <div className="space-y-3">
              <Field label="Nombres">
                <input name="firstName" className={inputClass} required />
              </Field>
              <Field label="Apellidos">
                <input name="lastName" className={inputClass} required />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Carnet / DNI">
                  <input name="docId" className={inputClass} />
                </Field>
                <Field label="Nº de socio">
                  <input name="shareNumber" type="number" min={1} className={inputClass} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Teléfono">
                  <input name="phone" className={inputClass} />
                </Field>
                <Field label="Correo">
                  <input name="email" type="email" className={inputClass} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fecha de ingreso">
                  <input
                    name="joinedAt"
                    type="date"
                    defaultValue={todayISO()}
                    className={inputClass}
                  />
                </Field>
                <Field label="Estado">
                  <select name="status" className={inputClass} defaultValue="activo">
                    <option value="activo">Activo</option>
                    <option value="inactivo">Inactivo</option>
                  </select>
                </Field>
              </div>
              <Field label="Observaciones">
                <textarea name="notes" rows={2} className={inputClass} />
              </Field>
            </div>
          </ActionForm>
        </Card>

        <Card
          title="Listado de socios"
          subtitle="Haz clic en un socio para editar su ficha"
          className="xl:col-span-2"
          padded={false}
        >
          {rows.length === 0 ? (
            <div className="p-5">
              <Empty>No hay socios registrados todavía.</Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Nº</th>
                    <th className="px-4 py-3">Socio</th>
                    <th className="px-4 py-3">Contacto</th>
                    <th className="px-4 py-3">Ingreso</th>
                    <th className="px-4 py-3 text-center">Quincenas pagadas</th>
                    <th className="px-4 py-3 text-right">Total pagado</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map(({ member, cells, paidCount, paidTotal }) => (
                    <tr key={member.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-500">
                        {member.shareNumber ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/socios/${member.id}`}
                          className="font-medium text-slate-900 hover:text-emerald-700"
                        >
                          {member.firstName} {member.lastName}
                        </Link>
                        <p className="text-xs text-slate-500">{member.docId ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{member.phone ?? "—"}</p>
                        <p className="text-xs text-slate-500">{member.email ?? "—"}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(member.joinedAt)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {paidCount} / {cells.filter((c) => c.overdue).length} vencidas
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatMoney(paidTotal)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(member.status)}>
                          {statusLabels[member.status] ?? member.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <form action={toggleMemberStatusAction}>
                          <input type="hidden" name="id" value={member.id} />
                          <input type="hidden" name="status" value={member.status} />
                          <SubmitButton variant="soft">
                            {member.status === "activo" ? "Desactivar" : "Activar"}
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
    </div>
  );
}
