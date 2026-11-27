"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin/action";
import { retryEmailLog } from "@/lib/notifications";

export async function retryEmailAction(id: string) {
  return adminAction(async () => {
    const ok = await retryEmailLog(z.uuid().parse(id));
    revalidatePath("/admin/correos");
    if (!ok) throw new Error("Volvió a fallar. Revisá el detalle del error.");
  }, "Correo reenviado");
}

export async function retryAllFailedAction(ids: string[]) {
  return adminAction(async () => {
    let ok = 0;
    for (const id of z.array(z.uuid()).max(100).parse(ids)) if (await retryEmailLog(id)) ok++;
    revalidatePath("/admin/correos");
    return { ok, total: ids.length };
  });
}
