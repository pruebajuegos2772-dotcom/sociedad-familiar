import { deleteUserAction, saveUserAction } from "@/lib/actions";
import { listMembers, listUsers } from "@/lib/queries";
import { formatDate } from "@/lib/money";
import { Badge, Card, Empty, Field, inputClass } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const current = await requireAdmin();
  const [users, members] = await Promise.all([listUsers(), listMembers(true)]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Usuarios y accesos</h1>
        <p className="mt-1 text-sm text-slate-500">
          Los administradores gestionan todo el sitio; los socios solo pueden ver
          la información.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Nuevo usuario" subtitle="Crea accesos para otros socios">
          <ActionForm action={saveUserAction} submitLabel="Crear usuario" resetOnSuccess>
            <div className="space-y-3">
              <Field label="Nombre de usuario" hint="Se usa para iniciar sesión">
                <input name="username" className={inputClass} required />
              </Field>
              <Field label="Contraseña" hint="Mínimo 6 caracteres">
                <input name="password" type="text" className={inputClass} required />
              </Field>
              <Field label="Rol">
                <select name="role" className={inputClass}>
                  <option value="socio">Socio (solo lectura)</option>
                  <option value="admin">Administrador</option>
                </select>
              </Field>
              <Field label="Socio vinculado">
                <select name="memberId" className={inputClass}>
                  <option value="">—</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.firstName} {member.lastName}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </ActionForm>
        </Card>

        <Card
          title="Usuarios registrados"
          subtitle={`${users.length} cuentas`}
          className="xl:col-span-2"
          padded={false}
        >
          {users.length === 0 ? (
            <div className="p-5">
              <Empty>No hay usuarios registrados.</Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Usuario</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Socio vinculado</th>
                    <th className="px-4 py-3">Creado</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{user.username}</p>
                        {user.id === current.userId && (
                          <p className="text-xs text-emerald-700">Tu cuenta</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={user.role === "admin" ? "violet" : "sky"}>
                          {user.role === "admin" ? "Administrador" : "Socio"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{user.memberName ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {user.id !== current.userId && (
                          <form action={deleteUserAction}>
                            <input type="hidden" name="id" value={user.id} />
                            <SubmitButton
                              variant="ghost"
                              confirm={`¿Eliminar el acceso de ${user.username}?`}
                            >
                              Eliminar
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

      <Card title="Cambiar contraseña de un usuario" subtitle="Deja la contraseña en blanco para no cambiarla">
        <ActionForm action={saveUserAction} submitLabel="Actualizar usuario">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Usuario existente">
              <select name="id" className={inputClass} required>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.username} ({user.role})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nueva contraseña (opcional)">
              <input name="password" type="text" className={inputClass} />
            </Field>
            <Field label="Rol">
              <select name="role" className={inputClass}>
                <option value="socio">Socio (solo lectura)</option>
                <option value="admin">Administrador</option>
              </select>
            </Field>
            <Field label="Socio vinculado">
              <select name="memberId" className={inputClass}>
                <option value="">—</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.firstName} {member.lastName}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
