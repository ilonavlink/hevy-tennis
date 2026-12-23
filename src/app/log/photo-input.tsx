"use client";

import { useRef, useState } from "react";
import { MAX_PHOTOS } from "@/lib/photos";

export type Photo = { blob: Blob; url: string };

// Hevy shows photos at up to 800x800, so sending more only slows the upload.
const MAX_SIDE = 1200;

/** Resizes to a JPEG. Redrawing also drops metadata such as the GPS location. */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.fillStyle = "#fff"; // transparent PNGs would turn black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Encoding failed"))), "image/jpeg", 0.85),
  );
}

export function PhotoInput({ photos, onChange }: { photos: Photo[]; onChange: (photos: Photo[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(files: File[]) {
    const room = MAX_PHOTOS - photos.length;
    setError(files.length > room ? `Hevy allows up to ${MAX_PHOTOS} photos per workout.` : null);
    setBusy(true);
    const added: Photo[] = [];
    for (const file of files.slice(0, room)) {
      try {
        const blob = await toJpeg(file);
        added.push({ blob, url: URL.createObjectURL(blob) });
      } catch {
        setError(`Couldn't open "${file.name}". Try a JPEG or PNG.`);
      }
    }
    onChange([...photos, ...added]);
    setBusy(false);
  }

  function remove(photo: Photo) {
    URL.revokeObjectURL(photo.url);
    onChange(photos.filter((p) => p !== photo));
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {photos.map((p, i) => (
          <div key={p.url} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
            <img src={p.url} alt={`Photo ${i + 1}`} className="h-24 w-24 rounded-lg object-cover" />
            <button
              type="button"
              aria-label={`Remove photo ${i + 1}`}
              onClick={() => remove(p)}
              className="absolute right-1 top-1 h-6 w-6 rounded-full bg-black/70 text-xs text-white"
            >
              ✕
            </button>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="h-24 w-24 rounded-lg border border-dashed border-neutral-500/50 text-sm text-neutral-500 hover:border-blue-600 hover:text-blue-600 disabled:opacity-50"
          >
            {busy ? "Adding…" : "+ Photo"}
          </button>
        )}
      </div>
      {/* No name: photos are added to the form after resizing. */}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        aria-label="Add photos"
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ""; // picking the same file again should work
          if (files.length) void add(files);
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
