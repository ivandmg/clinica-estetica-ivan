"use client";

import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function PasswordForm() {
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const password = String(f.get("password"));
    if (password.length < 10) return toast.error("La contraseña debe tener al menos 10 caracteres.");
    if (password !== String(f.get("confirm"))) return toast.error("Las contraseñas no coinciden.");
    setPending(true);
    const { error } = await createBrowserSupabase().auth.updateUser({ password });
    setPending(false);
    if (error) toast.error("No se pudo cambiar la contraseña. Volvé a ingresar e intentá de nuevo.");
    else {
      toast.success("Contraseña actualizada");
      form.reset();
    }
  }
  return (
    <form onSubmit={onSubmit} className="max-w-sm space-y-4">
      <div className="space-y-2">
        <Label htmlFor="password">Nueva contraseña</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">Repetir contraseña</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <KeyRound />} Cambiar contraseña
      </Button>
    </form>
  );
}
