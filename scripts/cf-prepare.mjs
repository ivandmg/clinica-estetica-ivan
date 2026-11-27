// Prepara la publicación en Cloudflare (lo ejecuta GitHub Actions antes de publicar):
//   1. Verifica que estén todos los secretos necesarios (con mensajes claros).
//   2. Crea (si no existen) los espacios KV de caché y escribe sus IDs en wrangler.jsonc.
//   3. Genera .secrets.json con las variables que necesita el sitio en Cloudflare.
// Nunca imprime el valor de un secreto.
import fs from "node:fs";

const env = process.env;
const errors = [];
const need = (name, hint) => {
  if (!env[name] || !env[name].trim()) errors.push(`  ✗ Falta ${name}${hint ? ` — ${hint}` : ""}`);
};

need("CLOUDFLARE_API_TOKEN", "token de API de Cloudflare (README, paso 6)");
need("CLOUDFLARE_ACCOUNT_ID", "ID de tu cuenta de Cloudflare (README, paso 6)");
need("SITE_URL", "variable SITE_URL, ej. https://clinica-estetica-ivan.tu-subdominio.workers.dev");
need("NEXT_PUBLIC_SUPABASE_URL");
need("NEXT_PUBLIC_SUPABASE_ANON_KEY");
need("SUPABASE_SERVICE_ROLE_KEY");
need("APP_SECRET", "texto aleatorio largo (README)");
need("CRON_SECRET", "texto aleatorio largo (README)");

if (errors.length) {
  console.error("\nNo se puede publicar todavía. Configurá en GitHub → Settings → Secrets and variables → Actions:\n");
  console.error(errors.join("\n"));
  console.error("\nVer README → 'Publicar en Cloudflare'.\n");
  process.exit(1);
}
if ((env.APP_SECRET ?? "").length < 16) {
  console.error("✗ APP_SECRET debe tener al menos 16 caracteres.");
  process.exit(1);
}

const config = fs.readFileSync("wrangler.jsonc", "utf8");
const workerName = config.match(/"name":\s*"([^"]+)"/)?.[1] ?? "clinica";
const api = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces`;
const headers = { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" };

async function ensureNamespace(title) {
  const list = await fetch(`${api}?per_page=100`, { headers }).then((r) => r.json());
  if (!list.success) {
    throw new Error(`Cloudflare rechazó el token o el ID de cuenta: ${JSON.stringify(list.errors)}`);
  }
  const found = list.result.find((n) => n.title === title);
  if (found) return found.id;
  const created = await fetch(api, { method: "POST", headers, body: JSON.stringify({ title }) }).then((r) => r.json());
  if (!created.success) throw new Error(`No se pudo crear el KV "${title}": ${JSON.stringify(created.errors)}`);
  console.log(`✓ Espacio KV creado: ${title}`);
  return created.result.id;
}

const cacheId = await ensureNamespace(`${workerName}-cache`);
const tagsId = await ensureNamespace(`${workerName}-tags`);
fs.writeFileSync("wrangler.jsonc", config.replace("KV_CACHE_ID", cacheId).replace("KV_TAGS_ID", tagsId));
console.log("✓ Caché KV lista");

const siteUrl = env.SITE_URL.replace(/\/$/, "");
const runtime = {
  NEXT_PUBLIC_SITE_URL: siteUrl,
  NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
  APP_SECRET: env.APP_SECRET,
  CRON_SECRET: env.CRON_SECRET,
  MANAGER_EMAIL: env.MANAGER_EMAIL || "ivandmg150@gmail.com",
  EMAIL_PROVIDER: env.EMAIL_PROVIDER || "gmail",
  EMAIL_FROM_NAME: env.EMAIL_FROM_NAME || "",
  EMAIL_FROM_ADDRESS: env.EMAIL_FROM_ADDRESS || "",
  GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID || "",
  GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET || "",
  RESEND_API_KEY: env.RESEND_API_KEY || "",
};
fs.writeFileSync(".secrets.json", JSON.stringify(Object.fromEntries(Object.entries(runtime).filter(([, v]) => v))));
console.log(`✓ ${Object.keys(runtime).filter((k) => runtime[k]).length} variables preparadas para Cloudflare`);
if (!env.GOOGLE_CLIENT_ID) console.log("• Aviso: sin GOOGLE_CLIENT_ID/SECRET no se podrá conectar Google Calendar ni enviar correos.");
