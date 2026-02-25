import type { CompositionData } from "../src/types";

export async function fetchComposition(): Promise<CompositionData | null> {
  const res = await fetch("/api/composition");
  if (!res.ok) return null;
  return res.json();
}

export async function saveComposition(data: CompositionData): Promise<void> {
  await fetch("/api/composition", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function uploadAudio(file: File): Promise<{ path: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload/audio", { method: "POST", body: form });
  return res.json();
}

export async function uploadMedia(file: File): Promise<{ path: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload/media", { method: "POST", body: form });
  return res.json();
}

export async function fetchMediaList(): Promise<{ name: string; path: string; type: string }[]> {
  const res = await fetch("/api/media");
  return res.json();
}

export async function deleteMedia(filename: string): Promise<void> {
  await fetch(`/api/media/${encodeURIComponent(filename)}`, { method: "DELETE" });
}

export async function fetchAudioList(): Promise<{ name: string; path: string }[]> {
  const res = await fetch("/api/audio");
  return res.json();
}

export async function fetchSfxList(): Promise<{ name: string; path: string }[]> {
  const res = await fetch("/api/sfx");
  return res.json();
}

export async function uploadSfx(file: File): Promise<{ path: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload/sfx", { method: "POST", body: form });
  return res.json();
}

export type SSECallback = (event: string, data: any) => void;

export function transcribeAudio(audioFile: string, onEvent: SSECallback): () => void {
  const controller = new AbortController();

  fetch("/api/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audioFile }),
    signal: controller.signal,
  }).then(async (res) => {
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      let currentEvent = "message";
      for (const line of lines) {
        if (line.startsWith("event: ")) {
          currentEvent = line.slice(7);
        } else if (line.startsWith("data: ")) {
          try {
            const data = JSON.parse(line.slice(6));
            onEvent(currentEvent, data);
          } catch {}
        }
      }
    }
  }).catch(() => {});

  return () => controller.abort();
}

export function buildComposition(title: string, audioFile: string, onEvent: SSECallback): () => void {
  const controller = new AbortController();

  fetch("/api/build", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, audioFile }),
    signal: controller.signal,
  }).then(async (res) => {
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      let currentEvent = "message";
      for (const line of lines) {
        if (line.startsWith("event: ")) {
          currentEvent = line.slice(7);
        } else if (line.startsWith("data: ")) {
          try {
            const data = JSON.parse(line.slice(6));
            onEvent(currentEvent, data);
          } catch {}
        }
      }
    }
  }).catch(() => {});

  return () => controller.abort();
}

export function renderVideo(onEvent: SSECallback): () => void {
  const controller = new AbortController();

  fetch("/api/render", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
    signal: controller.signal,
  }).then(async (res) => {
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      let currentEvent = "message";
      for (const line of lines) {
        if (line.startsWith("event: ")) {
          currentEvent = line.slice(7);
        } else if (line.startsWith("data: ")) {
          try {
            const data = JSON.parse(line.slice(6));
            onEvent(currentEvent, data);
          } catch {}
        }
      }
    }
  }).catch(() => {});

  return () => controller.abort();
}
