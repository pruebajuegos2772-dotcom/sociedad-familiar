import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/lib/actions";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { SidebarNav, type NavItem } from "@/components/Nav";
import { SubmitButton } from "@/components/SubmitButton";
import { ensureSeedData } from "@/lib/seed";

export const dynamic = "force-dynamic";

const navItems: NavItem[] = [
  { href: "/admin", label: "Panel", icon: "📊" },
  { href: "/admin/socios", label: "Socios", icon: "👥" },
  { href: "/admin/cuotas", label: "Cuotas quincenales", icon: "🗓️" },
  { href: "/admin/caja", label: "Caja", icon: "💰" },
  { href: "/admin/actividades", label: "Actividades", icon: "🎉" },
  { href: "/admin/usuarios", label: "Usuarios", icon: "🔑" },
  { href: "/admin/configuracion", label: "Configuración", icon: "⚙️" },
];

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await ensureSeedData();
  const user = await requireAdmin();
  const { societyName } = await getSettings();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between bg-slate-900 p-4 lg:flex">
        <div>
          <Link href="/admin" className="mb-6 flex items-center gap-3 px-2 pt-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-xl ring-1 ring-emerald-400/30">
              🏡
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">
                {societyName}
              </span>
              <span className="block text-xs text-slate-400">
                Panel de administración
              </span>
            </span>
          </Link>
          <SidebarNav items={navItems} />
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-sm font-medium text-white">{user.displayName}</p>
          <p className="text-xs text-slate-400">Administrador · {user.username}</p>
          <form action={logoutAction} className="mt-3">
            <SubmitButton variant="soft" className="w-full">
              Cerrar sesión
            </SubmitButton>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Link href="/admin" className="font-semibold text-slate-900">
              {societyName}
            </Link>
            <form action={logoutAction}>
              <SubmitButton variant="ghost">Salir</SubmitButton>
            </form>
          </div>
          <div className="overflow-x-auto px-3 pb-3">
            <SidebarNavMobile />
          </div>
        </header>
        <main className="flex-1 bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

function SidebarNavMobile() {
  const items: NavItem[] = navItems;
  return (
    <div className="flex gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200"
        >
          {item.icon} {item.label}
        </Link>
      ))}
    </div>
  );
}
