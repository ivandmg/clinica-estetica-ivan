import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-br from-brand-50 via-white to-brand-100 px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <Link href="/" className="flex justify-center" aria-label="Ir al sitio">
          <Logo />
        </Link>
        <div className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
          <div className="space-y-1 text-center">
            <h1 className="text-3xl font-semibold">{title}</h1>
            {subtitle && <p className="text-sm text-ink-500">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
