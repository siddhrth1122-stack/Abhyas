import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Db, Storage } from "../../types";

// File adapter (spec D-25): data/db.json under the process working directory
// (/app/data/db.json in the container). Writes are atomic: temp file, then rename.

export function fileDbPath(): string {
  // The ignore hint keeps the bundler from tracing the whole project into the standalone output.
  return path.join(/* turbopackIgnore: true */ process.cwd(), "data", "db.json");
}

export function createFileStorage(filePath: string = fileDbPath()): Storage {
  return {
    name: "file",
    async read(): Promise<Db | null> {
      let raw: string;
      try {
        raw = await readFile(filePath, "utf8");
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw err;
      }
      return JSON.parse(raw) as Db;
    },
    async write(db: Db): Promise<void> {
      const dir = path.dirname(filePath);
      await mkdir(dir, { recursive: true });
      const tmp = path.join(dir, `.db.json.${process.pid}.${randomBytes(6).toString("hex")}.tmp`);
      try {
        await writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
        await rename(tmp, filePath);
      } catch (err) {
        await rm(tmp, { force: true });
        throw err;
      }
    },
  };
}
