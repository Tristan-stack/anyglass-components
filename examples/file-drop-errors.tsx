"use client";

import { useEffect, useState } from "react";
import { FileDrop, type FileDropItem } from "@/components/anyglass/file-drop";

const START: FileDropItem[] = [
  { id: "contract", name: "contract-signed.pdf", size: 1_200_000, progress: 1 },
  { id: "drone", name: "drone-over-the-lake-take-3.mov", size: 96_000_000, progress: 0.62, error: "Connection lost" },
  { id: "notes", name: "notes.txt", size: 4_200, progress: 1 },
];

// Simulated upload.
export default function FileDropErrors() {
  const [files, setFiles] = useState(START);
  const sending = files.some((file) => !file.error && (file.progress ?? 0) < 1);

  useEffect(() => {
    if (!sending) return;
    const timer = setInterval(
      () => setFiles((list) => list.map((file) => (file.error ? file : { ...file, progress: Math.min((file.progress ?? 0) + 0.04, 1) }))),
      120,
    );
    return () => clearInterval(timer);
  }, [sending]);

  return (
    <FileDrop
      files={files}
      hint="100 MB at most"
      maxSize={100e6}
      onFilesAdded={(added) => setFiles((list) => [...list, ...added.map((file) => ({ id: crypto.randomUUID(), name: file.name, size: file.size, progress: 0 }))])}
      onRetry={(id) => setFiles((list) => list.map((file) => (file.id === id ? { ...file, error: undefined } : file)))}
      onRemove={(id) => setFiles((list) => list.filter((file) => file.id !== id))}
    />
  );
}
