import "server-only";
import type { Storage } from "../../types";
import { getConfig } from "../config";
import { createFileStorage } from "./file";
import { createVercelBlobStorage } from "./vercelBlob";

// Storage interface and adapter choice by STORAGE (spec D-43, 2.7). Default: file.
export type { Storage } from "../../types";

export function getStorage(): Storage {
  const storage = getConfig().storage;
  if (storage === "vercel-blob") return createVercelBlobStorage();
  return createFileStorage();
}
