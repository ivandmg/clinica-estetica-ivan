"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function RecoverForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    await createBrowserSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin/auth/callback?next=/admin/cuenta`,
    });
    // Siempre mostramos el mismo mensaje (no revelamos si el correo existe)
    setSent(true);
    setPending(false);
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <MailCheck className="mx-auto size-10 text-brand-500" />
        <p className="text-sm text-ink-600">
          Si el correo corresponde a una cuenta, en unos minutos vas a recibir un link para crear una nueva contraseña.
          Revisá también spam.
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/admin/login">Volver al login</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Correo</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Enviar link
      </Button>
      <Link href="/admin/login" className="flex items-center justify-center gap-1 text-sm text-brand-700 hover:underline">
        <ArrowLeft className="size-4" /> Volver
      </Link>
    </form>
  );
}
