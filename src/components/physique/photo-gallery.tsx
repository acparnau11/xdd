"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { Camera, Trash2, Check } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";
import { savePhotoRow, deletePhotoRow, type PhotoRow } from "@/app/(shell)/physique/photo-actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/cn";

const CATEGORY_LABELS: Record<string, string> = {
  front: "Frontal",
  back: "Espalda",
  left_profile: "Perfil izq.",
  right_profile: "Perfil der.",
  pose: "Pose",
  free: "Libre",
  other: "Otro",
};

interface GalleryPhoto extends PhotoRow {
  url: string | null;
}

/**
 * Galería de fotos de progreso + comparador.
 * - La subida va directo del navegador al bucket privado 'photos'
 *   (ruta {user_id}/… exige la policy de storage), y luego el action
 *   registra los metadatos.
 * - Las URLs se firman en cliente con la sesión del usuario (viven 1 h).
 */
export function PhotoGallery({ photos }: { photos: PhotoRow[] }) {
  // URLs firmadas por id (state: sobreviven a los revalidates del servidor).
  // El resto se deriva en render — sin sincronizar props con efectos.
  const [signedUrls, setSignedUrls] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [selected, setSelected] = useState<string[]>([]);
  const [category, setCategory] = useState<string>("front");
  const [uploadNote, setUploadNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteState, deleteAction] = useFormState(deletePhotoRow, {});
  const fileRef = useRef<HTMLInputElement>(null);

  const items: GalleryPhoto[] = photos.map((p) => ({
    ...p,
    url: signedUrls.get(p.id) ?? null,
  }));
  const itemIds = new Set(items.map((p) => p.id));
  // Selección efectiva: descarta ids que ya no existen (borrados/filtrados)
  const selectedIds = selected.filter((id) => itemIds.has(id));

  // Firma URLs de las filas sin url. El setState ocurre en el callback
  // async (nunca en el cuerpo del efecto) y solo si hay cambio real,
  // para no re-disparar el efecto en bucle.
  useEffect(() => {
    const missing = photos.filter((p) => !signedUrls.has(p.id));
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      const client = getBrowserClient();
      const paths = missing.map((p) => p.storage_path);
      const { data, error: signError } = await client.storage
        .from("photos")
        .createSignedUrls(paths, 3600);
      if (cancelled) return;
      if (signError) {
        setError(`No se pudieron firmar las URLs: ${signError.message}`);
        return;
      }
      const signed: { signedUrl: string | null }[] = (data ?? []) as {
        signedUrl: string | null;
      }[];
      setSignedUrls((prev) => {
        const next = new Map(prev);
        let changed = false;
        signed.forEach((d, i) => {
          if (d.signedUrl && !next.has(missing[i].id)) {
            next.set(missing[i].id, d.signedUrl);
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [photos, signedUrls]);

  const uploadFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setError(null);
      const client = getBrowserClient();
      let user: { id: string } | null = null;
      try {
        const { data } = await client.auth.getUser();
        user = data.user;
      } catch {
        setError("No se pudo confirmar la sesión (red); inténtalo de nuevo.");
        return;
      }
      if (!user) {
        setError("Sesión no encontrada; vuelve a iniciar sesión.");
        return;
      }
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) {
          setError(`"${file.name}" no es una imagen; se omitió.`);
          continue;
        }
        setBusy(file.name);
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${user.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upError } = await client.storage
          .from("photos")
          .upload(path, file, { contentType: file.type });
        if (upError) {
          setError(`Subida fallida (${file.name}): ${upError.message}`);
          continue;
        }
        const fd = new FormData();
        fd.set("storage_path", path);
        fd.set("category", category);
        fd.set("taken_at", new Date().toISOString().slice(0, 10));
        fd.set("note", uploadNote);
        const res = await savePhotoRow({}, fd);
        if (res.error) setError(res.error);
      }
      setBusy(null);
      setUploadNote("");
      if (fileRef.current) fileRef.current.value = "";
    },
    [category, uploadNote],
  );

  const toggleSelect = (id: string) => {
    setSelected((sel) => {
      const current = sel.filter((x) => itemIds.has(x)); // poda ids obsoletos
      if (current.includes(id)) return current.filter((x) => x !== id);
      if (current.length >= 2) return [current[1], id]; // ventana deslizante de 2
      return [...current, id];
    });
  };

  const comparing = selectedIds.length === 2;
  const comparePhotos = comparing
    ? selectedIds
        .map((id) => items.find((p) => p.id === id))
        .filter((p): p is GalleryPhoto => Boolean(p))
    : [];

  return (
    <div className="flex flex-col gap-4">
      {/* Subida */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-edge bg-carbon/60 p-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium tracking-wide text-ash uppercase">Categoría</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-accent-dim focus:outline-none"
          >
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium tracking-wide text-ash uppercase">
            Nota (opcional)
          </span>
          <input
            value={uploadNote}
            onChange={(e) => setUploadNote(e.target.value)}
            placeholder="p. ej. post-descarga, buena luz…"
            className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone placeholder:text-dim focus:border-accent-dim focus:outline-none"
          />
        </label>
        <Button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy !== null}
          loading={busy !== null}
        >
          <Camera className="size-4" aria-hidden />
          {busy ? `Subiendo ${busy}…` : "Subir fotos"}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          aria-label="Seleccionar fotos"
          onChange={(e) => void uploadFiles(e.target.files)}
        />
        <span className="text-[11px] text-dim">
          La fecha se registra como hoy; el bucket es privado (solo tú).
        </span>
      </div>

      {(error || deleteState.error) && (
        <p className="text-xs text-bad" role="alert">
          {error ?? deleteState.error}
        </p>
      )}

      {/* Comparador */}
      {comparing && (
        <div className="rounded-lg border border-accent/25 bg-accent/5 p-3">
          <p className="mb-2 text-xs font-semibold tracking-wide text-accent uppercase">
            Comparador
          </p>
          <div className="grid grid-cols-2 gap-3">
            {comparePhotos.map((p) => (
              <figure key={p.id} className="flex flex-col gap-1">
                {p.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.url}
                    alt={`Foto de progreso ${p.taken_at} (${CATEGORY_LABELS[p.category] ?? p.category})`}
                    className="h-72 w-full rounded-lg border border-edge object-contain"
                  />
                ) : (
                  <div className="flex h-72 items-center justify-center rounded-lg border border-edge bg-carbon text-xs text-dim">
                    Sin URL firmada
                  </div>
                )}
                <figcaption className="tabular text-[11px] text-ash">
                  {p.taken_at} · {CATEGORY_LABELS[p.category] ?? p.category}
                  {p.note ? ` · ${p.note}` : ""}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      {/* Galería */}
      {items.length === 0 ? (
        <EmptyState
          title="Sin fotos"
          description="Sube tus fotos de progreso para compararlas lado a lado. Las imágenes viven en tu bucket privado de Supabase."
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((p) => {
            const isSelected = selectedIds.includes(p.id);
            return (
              <figure
                key={p.id}
                className={cn(
                  "group relative flex flex-col gap-1 rounded-lg border p-2 transition-colors",
                  isSelected ? "border-accent/60 bg-accent/5" : "border-edge bg-carbon/60",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(p.id)}
                  aria-pressed={isSelected}
                  aria-label={
                    isSelected ? "Quitar del comparador" : "Añadir al comparador"
                  }
                  className="relative block overflow-hidden rounded-md"
                >
                  {p.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.url}
                      alt={`Foto de progreso ${p.taken_at}`}
                      loading="lazy"
                      className="h-44 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-44 w-full items-center justify-center bg-carbon text-[11px] text-dim">
                      Firmando URL…
                    </div>
                  )}
                  {isSelected && (
                    <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-accent text-on-accent">
                      <Check className="size-3.5" aria-hidden />
                    </span>
                  )}
                </button>
                <figcaption className="flex items-center justify-between gap-1">
                  <span className="tabular text-[11px] text-ash">
                    {p.taken_at}
                    <Badge tone="neutral" className="ml-1 text-[10px]">
                      {CATEGORY_LABELS[p.category] ?? p.category}
                    </Badge>
                  </span>
                  <form action={deleteAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-label={`Eliminar foto de ${p.taken_at}`}
                    >
                      <Trash2 className="size-4 text-bad" aria-hidden />
                    </Button>
                  </form>
                </figcaption>
                {p.note && <p className="text-[11px] text-dim">{p.note}</p>}
              </figure>
            );
          })}
        </div>
      )}
    </div>
  );
}