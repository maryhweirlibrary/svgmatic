import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

// One shared queue of cut jobs. Each job is a single SVG path made by the designer page.
// Optional: set a STAFF_CODE environment variable (scope: Functions) in Netlify to make the
// cutter actions (list, download, mark cut, remove) ask for a code. Sending a job never needs one.

const STORE = "cut-queue";
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // jobs older than a day are cleared out automatically
const MAX_D = 600_000; // characters of path data
const PATH_OK = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/;

const store = () => getStore({ name: STORE, consistency: "strong" });
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

type Meta = { name: string; created: number; status: "waiting" | "cut"; w: number; h: number };

function staffOk(req: Request) {
  const code = Netlify.env.get("STAFF_CODE");
  return !code || req.headers.get("x-staff-code") === code;
}

function cleanName(v: unknown) {
  return String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40);
}

async function listJobs() {
  const s = store();
  const { blobs } = await s.list();
  const now = Date.now();
  const jobs: (Meta & { id: string })[] = [];
  await Promise.all(blobs.map(async ({ key }) => {
    const m = await s.getMetadata(key);
    if (!m) return;
    const meta = m.metadata as unknown as Meta;
    if (now - meta.created > MAX_AGE_MS) { await s.delete(key); return; }
    jobs.push({ id: key, ...meta });
  }));
  jobs.sort((a, b) => a.created - b.created);
  return jobs;
}

export default async (req: Request, context: Context) => {
  const id = context.params.id;
  const s = store();

  if (req.method === "POST" && !id) {
    let body: any;
    try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
    const name = cleanName(body.name);
    const d = String(body.d ?? "");
    const w = Number(body.w), h = Number(body.h);
    if (!name) return json({ error: "Please type your name." }, 400);
    if (!d || d.length > MAX_D || !PATH_OK.test(d)) return json({ error: "That design couldn't be read." }, 400);
    if (!(w > 0 && h > 0 && w < 5000 && h < 5000)) return json({ error: "That design size looks wrong." }, 400);
    const created = Date.now();
    const key = `${created}-${Math.random().toString(36).slice(2, 8)}`;
    const meta: Meta = { name, created, status: "waiting", w, h };
    await s.setJSON(key, { d }, { metadata: meta });
    const jobs = await listJobs();
    const position = jobs.filter(j => j.status === "waiting").findIndex(j => j.id === key) + 1;
    return json({ ok: true, id: key, position });
  }

  if (!staffOk(req)) return json({ error: "Staff code needed." }, 401);

  if (req.method === "GET" && !id) return json({ jobs: await listJobs() });

  if (!id || !/^[0-9]+-[a-z0-9]+$/.test(id)) return json({ error: "Not found" }, 404);

  if (req.method === "GET") {
    const entry = await s.getWithMetadata(id, { type: "json" });
    if (!entry) return json({ error: "Not found" }, 404);
    return json({ id, ...(entry.metadata as object), d: (entry.data as any).d });
  }

  if (req.method === "PATCH") {
    const entry = await s.getWithMetadata(id, { type: "json" });
    if (!entry) return json({ error: "Not found" }, 404);
    let body: any = {};
    try { body = await req.json(); } catch {}
    const status = body.status === "cut" ? "cut" : "waiting";
    await s.setJSON(id, entry.data, { metadata: { ...(entry.metadata as object), status } });
    return json({ ok: true });
  }

  if (req.method === "DELETE") {
    await s.delete(id);
    return json({ ok: true });
  }

  return json({ error: "Method not allowed" }, 405);
};

export const config: Config = {
  path: ["/api/queue", "/api/queue/:id"],
  method: ["GET", "POST", "PATCH", "DELETE"],
};
