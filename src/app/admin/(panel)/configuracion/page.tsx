import type { Metadata } from "next";
import { SettingsEditor } from "@/components/admin/settings-editor";
import { PageHeader } from "@/components/admin/ui";
import { createSessionClient } from "@/lib/supabase/server";
import { getGoogleConnection, isGoogleConfigured } from "@/lib/google/oauth";
import { parseSettings } from "@/lib/validation/settings";

export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const db = await createSessionClient();
  const [settings, testimonials, faqs, google] = await Promise.all([
    db.from("settings").select("*").eq("id", 1).maybeSingle(),
    db.from("testimonials").select("*").order("sort_order"),
    db.from("faqs").select("*").order("sort_order"),
    getGoogleConnection(),
  ]);
  const { business, content, rules } = parseSettings(settings.data);
  return (
    <>
      <PageHeader title="Configuración" description="Todo lo que se muestra en la web y las reglas de reserva." />
      <SettingsEditor
        business={business}
        content={content}
        rules={rules}
        testimonials={testimonials.data ?? []}
        faqs={faqs.data ?? []}
        google={google ? { accountEmail: google.accountEmail, connectedAt: google.connectedAt } : null}
        googleConfigured={isGoogleConfigured()}
        emailProvider={(process.env.EMAIL_PROVIDER ?? "gmail").toLowerCase()}
      />
    </>
  );
}
