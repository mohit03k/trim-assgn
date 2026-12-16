import { randomUUID, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import {
  deserializeSavedReport,
  MAX_REPORT_BYTES,
  reportIdSchema,
  serializeSavedReport,
  type SavedReport,
} from "../saved-report";
import {
  reportEmailPayloadSchema,
  type PrivateReportEmail,
  type ReportEmailPayload,
} from "../report-email";
import { readBoundedText } from "./intake-provider";

type SqlArgument = string | number;
type Execute = (
  sql: string,
  args?: SqlArgument[],
) => Promise<Record<string, unknown>[]>;
export type ReportStore = {
  save: (snapshot: SavedReport) => Promise<void>;
  get: (id: string) => Promise<SavedReport | null>;
  admit: (ip: string, now?: number) => Promise<boolean>;
  admitEmail: (
    ip: string,
    email: string,
    now?: number,
  ) => Promise<"allowed" | "ip-limit" | "recipient-limit">;
  prepareEmail: (
    reportId: string,
    email: string,
    company: string,
    payload: ReportEmailPayload,
  ) => Promise<PrivateReportEmail>;
  markEmailAccepted: (id: string, providerId: string) => Promise<void>;
  close: () => void;
};
const SCHEMA = [
  // Contact data is deliberately separate from the public snapshot table.
  `CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, snapshot TEXT NOT NULL CHECK(length(snapshot) <= ${MAX_REPORT_BYTES}))`,
  "CREATE TABLE IF NOT EXISTS report_rate_limits (id TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires_at INTEGER NOT NULL)",
  `CREATE TABLE IF NOT EXISTS report_leads (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL, email TEXT NOT NULL, company TEXT NOT NULL,
    created_at TEXT NOT NULL, payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted')),
    provider_email_id TEXT, UNIQUE(report_id, email),
    FOREIGN KEY(report_id) REFERENCES reports(id) ON DELETE CASCADE
  )`,
];

const sqlValue = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), value: z.string() }),
  z.object({ type: z.literal("integer"), value: z.string() }),
  z.object({ type: z.literal("null") }),
]);
const pipelineSchema = z.object({
  results: z.array(
    z.object({
      type: z.literal("ok"),
      response: z.object({
        type: z.enum(["execute", "close"]),
        result: z
          .object({
            cols: z.array(z.object({ name: z.string() })),
            rows: z.array(z.array(sqlValue)),
          })
          .optional(),
      }),
    }),
  ),
});

export function tursoExecutor(
  url: string,
  token: string,
  fetcher: typeof fetch = fetch,
): Execute {
  const base = new URL(url.replace(/^(libsql|turso):/, "https:"));
  if (base.protocol !== "https:" || !token || base.username || base.password)
    throw new Error("Invalid report database configuration.");
  return async (sql, args = []) => {
    const response = await fetcher(`${base.origin}/v2/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: [
          {
            type: "execute",
            stmt: {
              sql,
              args: args.map((value) =>
                typeof value === "number"
                  ? { type: "integer", value: String(value) }
                  : { type: "text", value },
              ),
              want_rows: true,
            },
          },
          { type: "close" },
        ],
      }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error("Report database unavailable.");
    }
    const parsed = pipelineSchema.parse(
      JSON.parse(await readBoundedText(response, MAX_REPORT_BYTES + 100_000)),
    );
    const result = parsed.results[0]?.response.result;
    if (
      parsed.results.length !== 2 ||
      parsed.results[0]?.response.type !== "execute" ||
      parsed.results[1]?.response.type !== "close" ||
      !result
    )
      throw new Error("Invalid report database response.");
    return result.rows.map((row) =>
      Object.fromEntries(
        result.cols.map((col, i) => [
          col.name,
          row[i]?.type === "null"
            ? null
            : row[i] && "value" in row[i]
              ? row[i].value
              : undefined,
        ]),
      ),
    );
  };
}

export async function createReportStore(
  env: NodeJS.ProcessEnv = process.env,
  fetcher: typeof fetch = fetch,
): Promise<ReportStore> {
  let execute: Execute;
  let close = () => {};
  if (env.TURSO_DATABASE_URL || env.TURSO_AUTH_TOKEN) {
    if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN)
      throw new Error("Configure both Turso report database credentials.");
    execute = tursoExecutor(
      env.TURSO_DATABASE_URL,
      env.TURSO_AUTH_TOKEN,
      fetcher,
    );
  } else {
    if (env.NODE_ENV === "production")
      throw new Error(
        "Production reports require a persistent Turso database.",
      );
    const { DatabaseSync } = await import("node:sqlite");
    const path =
      env.REPORT_DATABASE_PATH === ":memory:"
        ? ":memory:"
        : resolve(env.REPORT_DATABASE_PATH || ".data/reports.sqlite");
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    const db = new DatabaseSync(path, { timeout: 5000 });
    db.exec("PRAGMA journal_mode=WAL");
    db.exec("PRAGMA foreign_keys=ON");
    close = () => db.close();
    execute = async (sql, args = []) => db.prepare(sql).all(...args);
  }
  try {
    for (const sql of SCHEMA) await execute(sql);
  } catch (error) {
    close();
    throw error;
  }
  async function admitBucket(
    scope: string,
    value: string,
    limit: number,
    window: number,
    now: number,
  ) {
    const expires = (Math.floor(now / window) + 1) * window;
    const id = `${scope}:${createHash("sha256").update(value).digest("hex")}:${expires}`;
    const rows = await execute(
      `INSERT INTO report_rate_limits (id, attempts, expires_at) VALUES (?, 1, ?)
      ON CONFLICT(id) DO UPDATE SET attempts = attempts + 1 WHERE attempts < ? RETURNING attempts`,
      [id, expires, limit],
    );
    return rows.length === 1;
  }
  return {
    async save(snapshot) {
      await execute(
        "INSERT INTO reports (id, created_at, snapshot) VALUES (?, ?, ?)",
        [snapshot.id, snapshot.createdAt, serializeSavedReport(snapshot)],
      );
    },
    async get(id) {
      if (!reportIdSchema.safeParse(id).success) return null;
      const rows = await execute("SELECT snapshot FROM reports WHERE id = ?", [
        id,
      ]);
      if (!rows.length) return null;
      if (typeof rows[0].snapshot !== "string")
        throw new Error("Invalid saved report.");
      const snapshot = deserializeSavedReport(rows[0].snapshot);
      if (snapshot.id !== id) throw new Error("Saved report ID mismatch.");
      return snapshot;
    },
    async admit(ip, now = Date.now()) {
      await execute("DELETE FROM report_rate_limits WHERE expires_at <= ?", [
        now,
      ]);
      return admitBucket("report", ip, 5, 600_000, now);
    },
    async admitEmail(ip, email, now = Date.now()) {
      await execute("DELETE FROM report_rate_limits WHERE expires_at <= ?", [
        now,
      ]);
      // Blocked recipient attempts still consume the IP allowance.
      if (!(await admitBucket("email-ip", ip, 5, 600_000, now)))
        return "ip-limit";
      if (
        !(await admitBucket(
          "email-recipient",
          email.toLowerCase(),
          3,
          86_400_000,
          now,
        ))
      )
        return "recipient-limit";
      return "allowed";
    },
    async prepareEmail(reportId, email, company, payload) {
      const rows = await execute(
        `INSERT INTO report_leads (id, report_id, email, company, created_at, payload)
        VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(report_id, email) DO UPDATE SET
        company = CASE WHEN status = 'pending' THEN excluded.company ELSE company END
        RETURNING id, created_at, status, payload`,
        [
          randomUUID(),
          reportId,
          email,
          company,
          new Date().toISOString(),
          JSON.stringify(reportEmailPayloadSchema.parse(payload)),
        ],
      );
      const row = z
        .object({
          id: z.string().uuid(),
          created_at: z.iso.datetime(),
          status: z.enum(["pending", "accepted"]),
          payload: z.string(),
        })
        .parse(rows[0]);
      return {
        id: row.id,
        createdAt: row.created_at,
        status: row.status,
        payload: reportEmailPayloadSchema.parse(JSON.parse(row.payload)),
      };
    },
    async markEmailAccepted(id, providerId) {
      const rows = await execute(
        "UPDATE report_leads SET status = 'accepted', provider_email_id = ? WHERE id = ? RETURNING id",
        [providerId, id],
      );
      if (rows.length !== 1)
        throw new Error("Email delivery record not found.");
    },
    close,
  };
}

let store: Promise<ReportStore> | undefined;
export function getReportStore() {
  if (!store)
    store = createReportStore().catch((error) => {
      store = undefined;
      throw error;
    });
  return store;
}
export async function getSavedReport(id: string) {
  if (!reportIdSchema.safeParse(id).success) return null;
  return (await getReportStore()).get(id);
}
