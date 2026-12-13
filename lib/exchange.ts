import JSZip from "jszip";
import { getMediaBlob, putBlob } from "./media-db";
import type { AppState, MediaRef } from "./types";

function allMedia(state: AppState): MediaRef[] {
  const refs: MediaRef[] = [];
  for (const city of state.cities) if (city.image) refs.push(city.image);
  for (const t of state.traditions) {
    if (t.image) refs.push(t.image);
    if (t.video) refs.push(t.video);
  }
  return [...new Map(refs.map((ref) => [ref.id, ref])).values()];
}

export async function exportTravelBook(state: AppState) {
  const zip = new JSZip();
  const media = allMedia(state);

  zip.file("manifest.json", JSON.stringify({
    format: "travelbook-web",
    version: 1,
    exportedAtUtc: new Date().toISOString(),
    state,
    media,
  }, null, 2));

  for (const ref of media) {
    const blob = await getMediaBlob(ref.id);
    if (blob) zip.file(`media/${ref.id}`, blob);
  }

  const out = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(out);
  const a = document.createElement("a");
  a.href = url;
  a.download = `TravelBook_${new Date().toISOString().slice(0, 10)}.travelbook`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importTravelBook(file: File): Promise<AppState> {
  try {
    const zip = await JSZip.loadAsync(file);
    const manifestEntry = zip.file("manifest.json");
    if (!manifestEntry) throw new Error("У файлі немає manifest.json");

    const manifest = JSON.parse(await manifestEntry.async("text")) as {
      state?: AppState;
      media?: MediaRef[];
    };

    if (!manifest.state) throw new Error("Некоректний формат TravelBook");

    for (const ref of manifest.media || []) {
      const entry = zip.file(`media/${ref.id}`);
      if (!entry) continue;
      const blob = await entry.async("blob");
      await putBlob(ref, blob);
    }

    return manifest.state;
  } catch (zipError) {
    try {
      const parsed = JSON.parse(await file.text()) as AppState;
      if (!parsed || !Array.isArray(parsed.cities) || !Array.isArray(parsed.routes)) throw zipError;
      return parsed;
    } catch {
      throw new Error("Не вдалося прочитати .travelbook файл.");
    }
  }
}
