"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABEL } from "./ui";

export function BookingsFilters({ professionals }: { professionals: { id: string; name: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  function set(key: string, value: string) {
    const sp = new URLSearchParams(params.toString());
    if (value && value !== "todos") sp.set(key, value);
    else sp.delete(key);
    sp.delete("pagina");
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  return (
    <div className="mb-4 grid gap-2 rounded-2xl border bg-white p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
      <form
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          set("q", q.trim());
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar cliente, celular, código…"
          className="h-9 pl-9"
          aria-label="Buscar"
        />
      </form>
      <Select value={params.get("profesional") ?? "todos"} onValueChange={(v) => set("profesional", v)}>
        <SelectTrigger size="sm" aria-label="Profesional">
          <SelectValue placeholder="Profesional" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Todos los profesionales</SelectItem>
          {professionals.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={params.get("estado") ?? "todos"} onValueChange={(v) => set("estado", v)}>
        <SelectTrigger size="sm" aria-label="Estado">
          <SelectValue placeholder="Estado" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Todos los estados</SelectItem>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <SelectItem key={k} value={k}>
              {v}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input type="date" className="h-9" aria-label="Desde" value={params.get("desde") ?? ""} onChange={(e) => set("desde", e.target.value)} />
      <Input type="date" className="h-9" aria-label="Hasta" value={params.get("hasta") ?? ""} onChange={(e) => set("hasta", e.target.value)} />
      <Button
        variant="ghost"
        size="sm"
        className="h-9"
        onClick={() => {
          setQ("");
          router.push(`${pathname}?vista=lista`);
        }}
      >
        <X /> Limpiar
      </Button>
    </div>
  );
}
