import { redirect } from "next/navigation";
import { loginAction } from "@/lib/actions";
import { getSessionUser } from "@/lib/auth";
import { ensureSeedData } from "@/lib/seed";
import { ActionForm } from "@/components/ActionForm";
import { Field, inputClass } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  await ensureSeedData();
  const user = await getSessionUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/portal");

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-3xl ring-1 ring-emerald-400/30">
            🏡
          </div>
          <h1 className="text-2xl font-bold text-white">Sociedad Familiar</h1>
          <p className="mt-1 text-sm text-slate-300">
            Cuotas quincenales, caja social y actividades
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-6 shadow-2xl">
          <h2 className="text-lg font-semibold text-slate-900">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-slate-500">
            Ingresa con tu cuenta de administrador o de socio.
          </p>
          <ActionForm action={loginAction} submitLabel="Entrar" className="mt-5">
            <div className="space-y-4">
              <Field label="Usuario">
                <input
                  name="username"
                  autoComplete="username"
                  className={inputClass}
                  placeholder="admin"
                  required
                />
              </Field>
              <Field label="Contraseña">
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  className={inputClass}
                  placeholder="••••••••"
                  required
                />
              </Field>
            </div>
          </ActionForm>
        </div>

        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
          <p className="font-semibold text-white">Cuentas de prueba</p>
          <ul className="mt-2 space-y-1">
            <li>
              🔐 Admin: <code className="text-emerald-300">admin</code> /{" "}
              <code className="text-emerald-300">admin1234</code>
            </li>
            <li>
              👤 Socio: <code className="text-emerald-300">maria</code> /{" "}
              <code className="text-emerald-300">socio1234</code>
            </li>
          </ul>
          <p className="mt-3 text-xs text-slate-400">
            Cambia estas contraseñas en la sección Administración → Usuarios.
          </p>
        </div>
      </div>
    </main>
  );
}
