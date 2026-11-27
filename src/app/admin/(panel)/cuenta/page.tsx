import type { Metadata } from "next";
import { PasswordForm } from "@/components/admin/password-form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function AccountPage() {
  const admin = await requireAdmin();
  return (
    <>
      <PageHeader title="Mi cuenta" description={admin.email} />
      <Panel>
        <h2 className="mb-4 font-sans text-lg font-semibold text-brand-900">Cambiar contraseña</h2>
        <PasswordForm />
      </Panel>
    </>
  );
}
