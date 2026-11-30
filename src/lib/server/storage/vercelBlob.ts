import "server-only";
import { get, put } from "@vercel/blob";
import type { Db, Storage } from "../../types";

// vercel-blob adapter (spec D-43, 2.12; architecture AD-12, 10.3). One JSON document at `abhyaas/db.json`,
// overwritten on every write. Docs used (PM-20, B-3): package `@vercel/blob` 2.9.0, files
// node_modules/@vercel/blob/dist/index.d.ts (`put`, `get`, `GetCommandOptions.useCache`) and
// node_modules/@vercel/blob/dist/create-folder-DoYODb65.d.ts (`BlobAccessType`, `CommonCreateBlobOptions`,
// `BlobCommandOptions.token`). The README in the package has no API details.
// - Access: `private` ("The blob requires authentication to access"), the most restrictive of
//   'public' | 'private'.
// - Token: BLOB_READ_WRITE_TOKEN (`BlobCommandOptions.token`: "@defaultvalue process.env.BLOB_READ_WRITE_TOKEN").
//   It is passed explicitly, so it takes priority over Vercel OIDC credentials; with no token every read
//   and write rejects (health "db":"error", storage_error; AC-51).
// - AD-12 read-after-write: `get` with `useCache: false` ("When false, fetches directly from origin storage,
//   guaranteeing the latest content at the cost of slower reads").
// - Overwrite: `allowOverwrite: true` and `addRandomSuffix: false`, so every write replaces the same pathname.

export const BLOB_PATHNAME = "abhyaas/db.json";

// Optional override, so the live link can start from an empty database without touching the old one.
function dbPathname(): string {
  const value = (process.env.BLOB_DB_PATHNAME ?? "").trim();
  return value === "" ? BLOB_PATHNAME : value;
}

export interface BlobSdk {
  put: typeof put;
  get: typeof get;
}

function token(): string {
  const value = (process.env.BLOB_READ_WRITE_TOKEN ?? "").trim();
  if (value === "") throw new Error("BLOB_READ_WRITE_TOKEN not set");
  return value;
}

export function createVercelBlobStorage(sdk: BlobSdk = { put, get }): Storage {
  return {
    name: "vercel-blob",
    async read(): Promise<Db | null> {
      const result = await sdk.get(dbPathname(), { access: "private", useCache: false, token: token() });
      if (result === null) return null;
      if (result.statusCode !== 200) throw new Error(`unexpected blob status ${result.statusCode}`);
      return JSON.parse(await new Response(result.stream).text()) as Db;
    },
    async write(db: Db): Promise<void> {
      await sdk.put(dbPathname(), JSON.stringify(db, null, 2), {
        access: "private",
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: "application/json",
        token: token(),
      });
    },
  };
}
