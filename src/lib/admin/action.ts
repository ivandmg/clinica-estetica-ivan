import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminUser } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/data/tags";

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string };

/** Verifica que quien llama sea el manager (cada acción del panel lo exige). */
export async function assertAdmin() {
  const admin = await getAdminUser();
  if (!admin) throw new Error("No autorizado");
  return admin;
}

/** Ejecuta una acción del panel con verificación y manejo de errores uniforme. */
export async function adminAction<T>(fn: () => Promise<T>, okMessage?: string): Promise<ActionResult<T>> {
  try {
    await assertAdmin();
    const data = await fn();
    return { ok: true, data, message: okMessage };
  } catch (error) {
    const message = (error as Error).message ?? "Error inesperado";
    console.error("[panel]", message);
    if (message === "No autorizado") return { ok: false, error: "Tu sesión expiró. Volvé a ingresar." };
    return { ok: false, error: friendlyDbError(message) };
  }
}

function friendlyDbError(message: string): string {
  if (message.includes("duplicate key") && message.includes("slug")) return "Ya existe otro elemento con ese nombre/URL.";
  if (message.includes("bookings_no_overlap")) return "Ese horario se superpone con otra cita del mismo profesional.";
  if (message.includes("availability_rules_no_overlap")) return "Hay bloques de horario que se superponen ese día.";
  if (message.includes("violates foreign key") && message.includes("bookings")) {
    return "No se puede borrar porque tiene reservas asociadas. Podés ocultarlo en su lugar.";
  }
  if (message.includes("violates foreign key")) return "No se puede borrar porque está en uso.";
  return message;
}

/** Actualiza el sitio público después de editar contenido desde el panel. */
export function refreshPublic(...tags: (keyof typeof CACHE_TAGS)[]) {
  for (const tag of tags) revalidateTag(CACHE_TAGS[tag], { expire: 0 });
  revalidatePath("/", "layout");
}
