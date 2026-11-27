/**
 * Loader de next/image sin servicio de optimización (gratis en Cloudflare):
 * elige la variante pre-generada más chica que alcanza para el tamaño pedido.
 *   /images/foto.webp            → foto-480.webp | foto-960.webp | foto.webp
 *   Supabase …/images/x.webp     → x-640.webp (miniatura subida por el panel) | x.webp
 * Otras URLs se devuelven tal cual.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  if (src.startsWith("/images/") && src.endsWith(".webp")) {
    if (width <= 480) return src.replace(/\.webp$/, "-480.webp");
    if (width <= 960) return src.replace(/\.webp$/, "-960.webp");
    return src;
  }
  if (src.includes("/storage/v1/object/public/images/") && src.endsWith(".webp") && width <= 640) {
    return src.replace(/\.webp$/, "-640.webp");
  }
  return src;
}
