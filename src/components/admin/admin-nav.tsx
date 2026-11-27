"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  CalendarDays,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  Sparkles,
  UserCog,
  Users,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Inicio", icon: LayoutDashboard, exact: true },
  { href: "/admin/reservas", label: "Reservas", icon: CalendarDays },
  { href: "/admin/catalogo", label: "Catálogo", icon: Sparkles },
  { href: "/admin/profesionales", label: "Profesionales", icon: Users },
  { href: "/admin/disponibilidad", label: "Disponibilidad", icon: Clock },
  { href: "/admin/configuracion", label: "Configuración", icon: Settings },
  { href: "/admin/correos", label: "Correos", icon: Mail },
  { href: "/admin/cuenta", label: "Mi cuenta", icon: UserCog },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  async function logout() {
    await createBrowserSupabase().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }
  return (
    <nav className="flex flex-1 flex-col gap-1 p-3" aria-label="Panel">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-brand-900 text-white" : "text-ink-600 hover:bg-brand-50 hover:text-brand-900",
            )}
          >
            <Icon className="size-4.5" /> {label}
          </Link>
        );
      })}
      <div className="mt-auto space-y-1 border-t pt-3">
        <a
          href="/"
          target="_blank"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-600 hover:bg-brand-50"
        >
          <ExternalLink className="size-4.5" /> Ver sitio
        </a>
        <button
          type="button"
          onClick={logout}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-600 hover:bg-orange-50 hover:text-orange-800"
        >
          <LogOut className="size-4.5" /> Salir
        </button>
      </div>
    </nav>
  );
}

export function AdminSidebar({ email }: { email: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-white lg:flex">
      <div className="border-b p-5">
        <Logo />
        <p className="mt-3 truncate text-xs text-ink-500">{email}</p>
      </div>
      <NavLinks />
    </aside>
  );
}

export function AdminTopbar({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-white/95 px-4 backdrop-blur lg:hidden">
      <Link href="/admin" aria-label="Inicio del panel">
        <Logo variant="icon" className="size-8" />
      </Link>
      <span className="font-serif text-lg font-semibold text-brand-900">Panel</span>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Abrir menú">
            <Menu className="size-6" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="flex w-72 flex-col gap-0 p-0">
          <SheetTitle className="sr-only">Menú del panel</SheetTitle>
          <div className="border-b p-5">
            <Logo />
            <p className="mt-3 truncate text-xs text-ink-500">{email}</p>
          </div>
          <NavLinks onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </header>
  );
}
