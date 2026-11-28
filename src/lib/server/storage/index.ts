import "server-only";
import type { Storage } from "../../types";
import { getConfig } from "../config";
import { createFileStorage } from "./file";

// Storage interface and adapter choice by STORAGE (spec D-43, 2.7). Default: file.
export type { Storage } from "../../types";

export function getStorage(): Storage {
  const storage = getConfig().storage;
  if (storage === "vercel-blob") {
    // The vercel-blob adapter is built in T20. Until then every read and write fails,
    // so /api/health reports "db":"error" and storage_error is logged.
    return {
      name: "vercel-blob",
      read: () => Promise.reject(new Error("vercel-blob adapter not built yet")),
      write: () => Promise.reject(new Error("vercel-blob adapter not built yet")),
    };
  }
  return createFileStorage();
}
