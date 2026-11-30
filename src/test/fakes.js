// テスト用の偽物（DB・Cookie・リクエストのヘッダー）。本物の DB を起動しなくてもサーバー処理を試せるようにする。
// 使い方：vi.mock("@/lib/prisma", async () => ({ prisma: (await import("@/test/fakes")).fakePrisma }))

// ---- DB ----
// テーブルは配列。where は「値が同じ」と { in }・{ lt }・{ gte } だけを扱う
const tables = { events: [], members: [], availability: [], rateLimitHits: [] };
let seq = 0;

const DEFAULTS = {
  events: () => ({ askTimeOfDay: false, creatorKeyHash: null, decidedDate: null, decidedSlot: null, createdAt: new Date() }),
  members: () => ({ submitted: false, isCreator: false, voteDate: null, voteSlot: null, createdAt: new Date() }),
  availability: () => ({}),
  rateLimitHits: () => ({ createdAt: new Date() }),
};

function matchesValue(actual, expected) {
  if (expected !== null && typeof expected === "object" && !(expected instanceof Date)) {
    if ("in" in expected) return expected.in.includes(actual);
    if ("lt" in expected) return actual < expected.lt;
    if ("gte" in expected) return actual >= expected.gte;
  }
  return actual === expected;
}

// where: { 複合ユニーク名: { a, b } } の形（memberId_date など）を、ふつうの条件に直す
function flatten(where = {}) {
  const out = {};
  for (const [key, value] of Object.entries(where)) {
    if (key.includes("_") && value && typeof value === "object" && !("in" in value)) Object.assign(out, value);
    else out[key] = value;
  }
  return out;
}

const matches = (row, where) => Object.entries(flatten(where)).every(([key, value]) => matchesValue(row[key], value));

function sortRows(rows, orderBy) {
  if (!orderBy) return rows;
  const [key, dir] = Object.entries(orderBy)[0];
  return [...rows].sort((x, y) => (x[key] < y[key] ? -1 : x[key] > y[key] ? 1 : 0) * (dir === "desc" ? -1 : 1));
}

// include（events → members → availability）を付けた形にする
function withInclude(name, row, include) {
  if (!row || !include) return row ? { ...row } : null;
  const out = { ...row };
  if (name === "events" && include.members) {
    const opts = include.members === true ? {} : include.members;
    const members = sortRows(tables.members.filter((m) => m.eventId === row.id && matches(m, opts.where)), opts.orderBy);
    out.members = members.map((m) => withInclude("members", m, opts.include));
  }
  if (name === "members" && include.availability) {
    out.availability = tables.availability.filter((a) => a.memberId === row.id).map((a) => ({ ...a }));
  }
  if (name === "members" && include.event) {
    out.event = { ...tables.events.find((e) => e.id === row.eventId) };
  }
  return out;
}

// 消したときに、つながっている行も消す（Prisma の onDelete: Cascade と同じ）
function cascade(name, removed) {
  const ids = removed.map((row) => row.id);
  if (name === "events") removeWhere("members", (m) => ids.includes(m.eventId));
  if (name === "members") removeWhere("availability", (a) => ids.includes(a.memberId));
}

function removeWhere(name, test) {
  const removed = tables[name].filter(test);
  tables[name] = tables[name].filter((row) => !test(row));
  cascade(name, removed);
  return removed;
}

const UNIQUE_FIELDS = {
  events: [["token"]],
  members: [["guestCodeHash"]],
  availability: [["memberId", "date"]],
  rateLimitHits: [],
};

function checkUnique(name, row, ignoreRow = null) {
  for (const fields of UNIQUE_FIELDS[name]) {
    const duplicate = tables[name].some(
      (other) => other !== ignoreRow && fields.every((f) => row[f] !== undefined && other[f] === row[f])
    );
    if (duplicate) throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
  }
}

function table(name) {
  const create = (data) => {
    const row = { id: `${name}-${++seq}`, ...DEFAULTS[name](), ...data };
    checkUnique(name, row);
    tables[name].push(row);
    return row;
  };
  return {
    findUnique: async ({ where, include }) => withInclude(name, tables[name].find((row) => matches(row, where)), include),
    findFirst: async ({ where, include } = {}) => withInclude(name, tables[name].find((row) => matches(row, where)), include),
    findMany: async ({ where, include, orderBy } = {}) =>
      sortRows(tables[name].filter((row) => matches(row, where)), orderBy).map((row) => withInclude(name, row, include)),
    count: async ({ where } = {}) => tables[name].filter((row) => matches(row, where)).length,
    create: async ({ data }) => ({ ...create(data) }),
    createMany: async ({ data }) => {
      data.forEach(create);
      return { count: data.length };
    },
    update: async ({ where, data }) => {
      const row = tables[name].find((r) => matches(r, where));
      if (!row) throw Object.assign(new Error("Record not found"), { code: "P2025" });
      checkUnique(name, { ...row, ...data }, row);
      return { ...Object.assign(row, data) };
    },
    updateMany: async ({ where, data }) => {
      const rows = tables[name].filter((row) => matches(row, where));
      rows.forEach((row) => Object.assign(row, data));
      return { count: rows.length };
    },
    upsert: async ({ where, create: createData, update }) => {
      const row = tables[name].find((r) => matches(r, where));
      if (row) return { ...Object.assign(row, update) };
      return { ...create(createData) };
    },
    delete: async ({ where }) => {
      const row = tables[name].find((r) => matches(r, where));
      if (!row) throw Object.assign(new Error("Record not found"), { code: "P2025" });
      removeWhere(name, (r) => r === row);
      return { ...row };
    },
    deleteMany: async ({ where } = {}) => ({ count: removeWhere(name, (row) => matches(row, where)).length }),
  };
}

let txQueue = Promise.resolve();

function snapshotTables() {
  return Object.fromEntries(Object.entries(tables).map(([k, rows]) => [k, rows.map((r) => ({ ...r }))]));
}

function restoreTables(snap) {
  for (const [k, rows] of Object.entries(snap)) tables[k] = rows;
}

export const fakePrisma = {
  event: table("events"),
  member: table("members"),
  availability: table("availability"),
  rateLimitHit: table("rateLimitHits"),
  $transaction: (actions) => {
    const run = async () => {
      const snap = snapshotTables();
      try {
        return typeof actions === "function" ? await actions(fakePrisma) : await Promise.all(actions);
      } catch (error) {
        restoreTables(snap);
        throw error;
      }
    };
    const next = txQueue.then(run, run);
    txQueue = next.catch(() => {});
    return next;
  },
};

// テストごとに DB の中身を入れ直す。渡さなかったテーブルは空にする
export const fakeDb = {
  reset(data = {}) {
    for (const name of Object.keys(tables)) tables[name] = (data[name] ?? []).map((row) => ({ ...row }));
  },
  get tables() {
    return tables;
  },
};

// ---- Cookie ----
const jar = new Map();
export const fakeCookies = {
  get: (name) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  getAll: () => [...jar].map(([name, value]) => ({ name, value })),
  has: (name) => jar.has(name),
  set: (name, value) => {
    jar.set(name, value);
  },
  delete: (name) => {
    jar.delete(name);
  },
  clear: () => jar.clear(),
};

// ---- リクエストのヘッダー ----
const headerValues = new Map();
export const fakeHeaders = {
  get: (name) => headerValues.get(name.toLowerCase()) ?? null,
  set: (name, value) => headerValues.set(name.toLowerCase(), value),
};
