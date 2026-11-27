import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/admin/auth-card";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Ingresar" };

export default function LoginPage() {
  return (
    <AuthCard title="Panel de gestión" subtitle="Ingresá con tu correo y contraseña">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
