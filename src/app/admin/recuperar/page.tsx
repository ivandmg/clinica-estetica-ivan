import type { Metadata } from "next";
import { AuthCard } from "@/components/admin/auth-card";
import { RecoverForm } from "@/components/admin/recover-form";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPage() {
  return (
    <AuthCard title="Recuperar contraseña" subtitle="Te enviamos un correo con un link para crear una nueva">
      <RecoverForm />
    </AuthCard>
  );
}
