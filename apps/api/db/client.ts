/**
 * SQLite connection (file in apps/api/data/, gitignored). Migrations run on
 * first import, so a fresh clone works with a single `pnpm dev`.
 */
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

const dataDir = fileURLToPath(new URL("../data/", import.meta.url));
mkdirSync(dataDir, { recursive: true });

const sqlite = new Database(`${dataDir}app.db`);
sqlite.pragma("journal_mode = WAL"); // readers don't block the writer

export const db = drizzle(sqlite, { schema });
migrate(db, {
	migrationsFolder: fileURLToPath(new URL("./migrations", import.meta.url)),
});
