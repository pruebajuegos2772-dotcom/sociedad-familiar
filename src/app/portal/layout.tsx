import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { TopNav, type NavItem } from "@/components/Nav";
import { SubmitButton } from "@/components/SubmitButton";
import { ensureSeedData } from "@/lib/seed";

export const dynamic = "force-dynamic";

const navItems: NavItem[] = [
  { href: "/portal", label: "Inicio", icon: "🏠" },
  { href: "/portal/cuotas", label: "Cuotas", icon: "🗓️" },
  { href: "/portal/caja", label: "Caja social", icon: "💰" },
  { href: "/portal/actividades", label: "Actividades", icon: "🎉" },
];

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  await ensureSeedData();
  const user = await requireUser();
  const { societyName } = await getSettings();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/portal" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-xl ring-1 ring-emerald-500/20">
              🏡
            </span>
            <span>
              <span className="block text-sm font-semibold text-slate-900">
                {societyName}
              </span>
              <span className="block text-xs text-slate-500">
                Portal de socios · {user.displayName}
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            {user.role === "admin" && (
              <Link
                href="/admin"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
              >
                Ir a administración
              </Link>
            )}
            <form action={logoutAction}>
              <SubmitButton variant="soft">Cerrar sesión</SubmitButton>
            </form>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
          <TopNav items={navItems} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        Información de la sociedad familiar · actualizada en tiempo real
      </footer>
    </div>
  );
}
