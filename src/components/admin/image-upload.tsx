"use client";

import { useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import { toast } from "sonner";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/public/smart-image";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

/**
 * Sube una imagen al bucket "images" de Supabase Storage.
 * Antes de subir la comprime y la convierte a WebP (máx. 1600 px, ~300 KB):
 * así el sitio carga rápido aunque la foto original sea pesada.
 */
export function ImageUpload({
  value,
  onChange,
  folder,
  aspect = "aspect-[4/3]",
  label = "Foto",
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  folder: string;
  aspect?: string;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handle(file: File) {
    if (!file.type.startsWith("image/")) return toast.error("El archivo debe ser una imagen.");
    if (file.size > 25 * 1024 * 1024) return toast.error("La imagen es demasiado grande (máx. 25 MB).");
    setUploading(true);
    try {
      const compressed = await imageCompression(file, {
        maxWidthOrHeight: 1600,
        maxSizeMB: 0.35,
        fileType: "image/webp",
        initialQuality: 0.82,
        // Sin Web Worker: la librería no descarga nada de CDNs externos
        useWebWorker: false,
      });
      // Miniatura de 640 px para celulares y tarjetas (la usa src/lib/image-loader.ts)
      const thumb = await imageCompression(file, {
        maxWidthOrHeight: 640,
        maxSizeMB: 0.08,
        fileType: "image/webp",
        initialQuality: 0.78,
        useWebWorker: false,
      });
      const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.webp`;
      const supabase = createBrowserSupabase();
      const opts = { contentType: "image/webp", cacheControl: "31536000", upsert: false };
      const [full, small] = await Promise.all([
        supabase.storage.from("images").upload(path, await compressed.arrayBuffer(), opts),
        supabase.storage.from("images").upload(path.replace(/\.webp$/, "-640.webp"), await thumb.arrayBuffer(), opts),
      ]);
      if (full.error) throw full.error;
      if (small.error) throw small.error;
      const { data } = supabase.storage.from("images").getPublicUrl(path);
      onChange(data.publicUrl);
      toast.success(`Imagen subida (${Math.round(compressed.size / 1024)} KB)`);
    } catch (e) {
      console.error(e);
      toast.error("No se pudo subir la imagen. Intentá de nuevo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium text-ink-800">{label}</span>
      <div
        className={cn("relative overflow-hidden rounded-xl border-2 border-dashed bg-brand-50/50", aspect)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) handle(f);
        }}
      >
        {value ? (
          <SmartImage src={value} alt="" fill sizes="400px" className="object-cover" />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 text-sm text-ink-500"
          >
            <ImagePlus className="size-8 text-brand-400" /> Tocá o arrastrá una imagen
          </button>
        )}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 className="size-7 animate-spin text-brand-700" />
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={() => inputRef.current?.click()}>
          <ImagePlus /> {value ? "Reemplazar" : "Subir"}
        </Button>
        {value && (
          <Button type="button" size="sm" variant="ghost" disabled={uploading} onClick={() => onChange(null)}>
            <Trash2 /> Quitar
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handle(f);
        }}
      />
    </div>
  );
}
