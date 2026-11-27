import "server-only";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";

export interface AdminUser {
  id: string;
  email: string;
}

/**
 * Usuario manager de la sesión actual, o null.
 * Doble verificación: sesión válida en Supabase Auth (getUser valida el JWT con
 * el servidor) Y presencia en la tabla admin_users.
 */
export async function getAdminUser(): Promise<AdminUser | null> {
  const supabase = await createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!data) return null;
  return { id: user.id, email: user.email ?? "" };
}

/** Para páginas y acciones del panel: redirige al login si no es manager. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdminUser();
  // Con sesión pero sin permisos de manager → login con aviso (sin bucles de redirección)
  if (!admin) redirect("/admin/login?error=sin-permiso");
  return admin;
}
