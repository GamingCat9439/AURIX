import { normalizeRequest } from "./routing.mjs";
import { extra } from "./extra.mjs";
import { folders, engines, settingsPages, zones } from "./catalog.mjs";
import { z } from "zod";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const line = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[^\x00-\x1f]+$/);
const empty = z.strictObject({});
export const registry = {};
function action(
  id,
  name,
  description,
  input = empty,
  permission = "",
  confirm = false,
) {
  registry[id] = {
    id,
    name,
    description,
    input,
    output: z.string(),
    permission,
    risk: confirm ? "sensitive" : permission ? "controlled" : "local",
    confirm,
    timeout: 15000,
    cancellable: false,
  };
}
const content = z.string().trim().min(1).max(1400);
const kind = z.enum(["task", "note"]);
action(
  "webSearch",
  "Web search",
  "Open browser results",
  z.strictObject({
    query: content,
    rank: z.number().int().min(1).max(10).optional(),
    engine: z.enum(Object.keys(engines)),
    browser: z.literal("Edge").optional(),
    site: line.optional(),
  }),
  "web",
  true,
);
action(
  "folder",
  "Open folder",
  "Open a known user folder",
  z.strictObject({ name: z.enum(folders) }),
  "files",
  true,
);
action(
  "copy",
  "Copy text",
  "Replace clipboard text",
  z.strictObject({ text: content }),
  "clipboard",
  true,
);
action("displays", "Display information", "List screen sizes and scaling");
action(
  "record",
  "Save item",
  "Add a task or note",
  z.strictObject({ kind, text: content }),
);
action(
  "records",
  "List items",
  "Read tasks or notes",
  z.strictObject({ kind }),
);
action(
  "changeRecord",
  "Edit item",
  "Change a task or note",
  z.strictObject({
    kind,
    op: z.enum(["complete", "finish", "reopen", "remove"]),
    number: z.number().int().positive(),
  }),
);
action(
  "stopwatch",
  "Stopwatch",
  "Measure elapsed time",
  z.strictObject({ op: z.enum(["start", "stop", "check", "lap", "reset"]) }),
);
action("cancelTimer", "Cancel timer", "Cancel the most recently created timer");
action(
  "wait",
  "Wait",
  "Pause between commands",
  z.strictObject({ seconds: z.number().int().min(1).max(12) }),
);
action(
  "zone",
  "World clock",
  "Read time in another city",
  z.strictObject({ city: z.enum(Object.keys(zones)) }),
);
action(
  "calendar",
  "Calendar",
  "Calculate dates",
  z.strictObject({
    mode: z.enum(["days until", "date in", "what day is"]),
    value: line,
  }),
);
action(
  "transform",
  "Text tools",
  "Transform text locally",
  z.strictObject({ op: line, text: content }),
);
action("uuid", "UUID", "Generate a unique identifier");
action(
  "choose",
  "Pick one",
  "Choose from a list",
  z.strictObject({ choices: z.array(line).min(2).max(50) }),
);
action(
  "random",
  "Random number",
  "Pick an integer",
  z.strictObject({
    lo: z.number().int().min(0).max(1e9),
    hi: z.number().int().min(0).max(1e9),
  }),
);
action(
  "numbers",
  "Math",
  "Aggregate numbers",
  z.strictObject({
    op: z.enum(["average", "sum", "square root"]),
    values: z.array(z.number()).min(1).max(100),
  }),
);
action("time", "Time & date", "Read the local clock");
action("system", "System status", "Read memory, CPU, disk and uptime");
action(
  "calc",
  "Calculator",
  "Arithmetic and unit conversions",
  z.strictObject({ expr: line }),
);
action(
  "timer",
  "Set reminder",
  "Notify while AURIX is running",
  z.strictObject({
    seconds: z.number().int().min(1).max(31536000),
    label: line,
  }),
);
action("timers", "List timers", "Read scheduled alerts");
action(
  "remember",
  "Save a fact",
  "Write explicitly requested text to memory",
  z.strictObject({ text: line }),
  "memory",
  true,
);
action("recall", "Recall facts", "Show saved facts locally");
action(
  "launch",
  "Open application",
  "Launch an installed Start menu entry",
  z.strictObject({ target: line }),
  "applications",
);
action(
  "site",
  "Open website",
  "Visit an HTTPS address in the selected browser",
  z.strictObject({
    browser: z.literal("Edge").optional(),
    url: z
      .url()
      .max(2048)
      .refine((v) => {
        try {
          let u = new URL(v);
          return u.protocol === "https:" && !u.username && !u.password;
        } catch {
          return false;
        }
      }),
  }),
  "web",
  true,
);
action(
  "settings",
  "Windows settings",
  "Open a settings page",
  z.strictObject({
    page: z.enum(Object.values(settingsPages)),
  }),
  "applications",
);
action(
  "file",
  "Open document",
  "Choose a document in the system dialog",
  empty,
  "files",
  true,
);
action(
  "search",
  "Find files",
  "Search by name inside a folder you choose",
  z.strictObject({ term: line }),
  "files",
  true,
);
action("windows", "List windows", "Read open window titles", empty, "windows");
action(
  "window",
  "Arrange window",
  "Move or focus a named window",
  z.strictObject({
    op: z.enum([
      "left",
      "right",
      "center",
      "minimize",
      "maximize",
      "restore",
      "focus",
      "monitor",
    ]),
    target: line,
    monitor: z.number().int().min(1).max(16),
  }),
  "windows",
);
action(
  "close",
  "Request close",
  "Ask a named window to close normally",
  z.strictObject({ target: line }),
  "windows",
  true,
);
action(
  "media",
  "Media control",
  "Send a playback or audio control",
  z.strictObject({
    key: z.enum([
      "toggle",
      "next",
      "previous",
      "quieter",
      "louder",
      "mute",
      "unmute",
      "volume",
    ]),
    level: z.number().int().min(0).max(100),
  }),
  "media",
);
action(
  "desktop",
  "Show desktop",
  "Toggle desktop visibility",
  empty,
  "windows",
);
action("help", "Command guide", "List supported commands");
export const help =
  "Press Ctrl + K to browse commands. Try “search for gamingcat eu and click the first result”, “search YouTube for cats”, “add task finish homework”, “open downloads”, “time in Tokyo”, “start stopwatch”, “open Spotify”, “snap it left”, “move it to my second monitor”, “list windows”, “set volume to 40%”, “next track”, “system status”, “open sound settings”, “find files named report”, “open file”, “timer 10 minutes”, “remind me to stretch in 2 hours”, “convert 6 ft to cm”, “remember that I like jazz” or “what do you remember?”. With AI enabled, try “suggest steps for a 25 minute focus timer and a 30 minute break reminder”.";
export function validate(a) {
  if (!Object.hasOwn(registry, a?.id)) throw Error("Unknown action");
  return { id: a.id, args: registry[a.id].input.parse(a.args) };
}
export function permission(a, allowed, quick = false) {
  const r = registry[validate(a).id];
  if (
    quick &&
    [
      "site",
      "webSearch",
      "launch",
      "media",
      "window",
      "windows",
      "settings",
      "folder",
      "desktop",
      "copy",
      "file",
      "search",
      "remember",
    ].includes(a.id)
  )
    return "run";
  return r.confirm
    ? "once"
    : !r.permission || allowed.includes(r.permission)
      ? "run"
      : "ask";
}
const units = {
  mph: ["speed", 1.609344],
  kmh: ["speed", 1],
  mps: ["speed", 3.6],
  knots: ["speed", 1.852],
  ml: ["volume", 0.001],
  l: ["volume", 1],
  gal: ["volume", 3.785411784],
  ms: ["time", 0.001],
  day: ["time", 86400],
  days: ["time", 86400],
  weeks: ["time", 604800],
  yd: ["distance", 0.9144],
  nm: ["distance", 1e-9],
  mg: ["mass", 0.000001],
  oz: ["mass", 0.028349523125],
  kb: ["bytes", 0.001],
  bytes: ["bytes", 0.000001],
  kib: ["binary", 1],
  mib: ["binary", 1024],
  gib: ["binary", 1048576],
  mm: ["distance", 0.001],
  cm: ["distance", 0.01],
  m: ["distance", 1],
  km: ["distance", 1000],
  ft: ["distance", 0.3048],
  in: ["distance", 0.0254],
  mi: ["distance", 1609.344],
  g: ["mass", 0.001],
  kg: ["mass", 1],
  lb: ["mass", 0.45359237],
  s: ["time", 1],
  min: ["time", 60],
  h: ["time", 3600],
  mb: ["bytes", 1],
  gb: ["bytes", 1000],
  tb: ["bytes", 1e6],
};
export function calculate(expr) {
  let m = expr
    .toLowerCase()
    .match(/^(-?\d+(?:\.\d+)?)\s*°?([a-z]+)\s+(?:in|to)\s+°?([a-z]+)$/);
  const fmt = (x) => {
    if (!Number.isFinite(x)) throw Error("Undefined result");
    return String(+x.toPrecision(8));
  };
  if (m) {
    let [, n, a, b] = m,
      u = units[a],
      v = units[b];
    if (a === "c" && b === "f") return fmt(n * 1.8 + 32) + " °F";
    if (a === "f" && b === "c") return fmt((n - 32) / 1.8) + " °C";
    if (!Array.isArray(u) || u[0] !== v?.[0])
      throw Error("Use matching units such as cm and ft.");
    return fmt((n * u[1]) / v[1]) + " " + b;
  }
  let s = expr.replace(/\s/g, ""),
    i = 0;
  function atom() {
    if (s[i] === "-") {
      i++;
      return -atom();
    }
    if (s[i] === "(") {
      i++;
      let n = sum();
      if (s[i++] !== ")") throw Error("Missing closing parenthesis");
      return n;
    }
    let num = s.slice(i).match(/^(?:\d+\.?\d*|\.\d+)/);
    if (!num) throw Error("Check the calculation.");
    i += num[0].length;
    return +num[0];
  }
  function product() {
    let x = atom();
    while (["*", "/"].includes(s[i]))
      x = s[i++] === "*" ? x * atom() : x / atom();
    return x;
  }
  function sum() {
    let x = product();
    while (["+", "-"].includes(s[i]))
      x += s[i++] === "+" ? product() : -product();
    return x;
  }
  let n = sum();
  if (i !== s.length) throw Error("Use + − * / and parentheses.");
  return fmt(n);
}
export function parse(text, last = "") {
  const t = normalizeRequest(text)
    .replace(/[?!.]$/, "")
    .trim();
  const s = t.toLowerCase(),
    a = (id, args = {}) => validate({ id, args });
  const extended = extra(t, a);
  if (extended) return extended;
  let m;
  if (/^(help|commands|what can you do)$/.test(s)) return a("help");
  if (
    /^(time|date|today|what(?:'s| is) (?:the )?(?:current )?(?:time|date)(?: today| now)?|what time is it)$/.test(
      s,
    )
  )
    return a("time");
  if (
    /^(?:show |check |show me |what is )?(?:my |the )?(system|system status|system info|performance|hardware|cpu|ram|memory usage|disk|storage|uptime|battery)(?: usage| information)?$/.test(
      s,
    )
  )
    return a("system");
  if (/^(list |show |show my )?(timers|reminders)$/.test(s)) return a("timers");
  if (/^(what do you remember|recall|show facts)$/.test(s)) return a("recall");
  if ((m = t.match(/^remember (?:that )?(.+)$/i)))
    return a("remember", { text: m[1] });
  if (
    (m = t.match(
      /^(?:(?:set |start )?(?:a )?timer(?: for)? |(?:set |start )?(?:a )?(?=\d)|remind me (?:to (.+?) )?in )(\d+)[ -]*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d)(?: timer| to (.+))?$/i,
    ))
  )
    return a("timer", {
      label: m[1] || m[4] || "Timer",
      seconds:
        +m[2] * { s: 1, m: 60, h: 3600, d: 86400 }[m[3][0].toLowerCase()],
    });
  const exp = s
    .replace(/^(calculate|what is|what's|convert) /, "")
    .replace(/km\/h/g, "kmh")
    .replace(/m\/s/g, "mps")
    .replace(/×/g, "*")
    .replace(/÷/g, "/");
  if (
    (/^[\d\s+*/.()\-]+$/.test(exp) && /\d/.test(exp)) ||
    /^-?[\d.]+\s*°?\w+ (in|to) °?\w+$/.test(exp)
  )
    return a("calc", { expr: exp });
  if (
    /^(list |show )?(open windows|windows|running apps|running applications)$/.test(
      s,
    )
  )
    return a("windows");
  if (s === "show desktop") return a("desktop");
  if (/^open (a )?(file|document)$/.test(s)) return a("file");
  if ((m = t.match(/^(?:find|search for) files? (?:named )?(.+)$/i)))
    return a("search", { term: m[1] });
  const edge =
    t.match(
      /^(?:open|launch|start) (?:microsoft )?edge(?:,? (?:and (?:then )?|then )?(?:go to|navigate to|visit|open|browse to)| at| to)? (\S+)$/i,
    ) ||
    t.match(
      /^(?:open|visit|go to|browse to) (\S+) (?:in|with|using|on) (?:microsoft )?edge$/i,
    );
  if (edge) {
    const raw = edge[1];
    if (!/^(?:https:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#][^\s\\]*)?$/i.test(raw))
      return null;
    const url = new URL(/^https:/i.test(raw) ? raw : "https://" + raw);
    return a("site", { browser: "Edge", url: url.href });
  }
  if ((m = t.match(/^(?:open|launch|start|go to|visit) (.+)$/i))) {
    let target = m[1].replace(/^(?:my |the )/i, "");
    if (
      /^https:\/\//i.test(target) ||
      (/^[\w.-]+\.[a-z]{2,}(?:\/\S*)?$/i.test(target) &&
        !/[.](exe|lnk|bat|cmd)$/i.test(target))
    )
      return a("site", {
        url: target.includes("://") ? target : "https://" + target,
      });
    if (
      /^(?:go to|visit) /i.test(t) ||
      /\s(?:and|then|to|with)\s/i.test(target) ||
      target.includes("://")
    )
      return null;
    return a("launch", { target });
  }
  const ref = (x) => {
    if (!x || /^(it|that|the window|this window)$/i.test(x)) {
      if (!last)
        throw Error(
          "Which app? Include its name, for example “snap Spotify left”.",
        );
      return last;
    }
    return x;
  };
  if (
    (m = t.match(
      /^(minimize|maximize|restore|focus|switch to|center|close) (.+)$/i,
    ))
  )
    return m[1].toLowerCase() === "close"
      ? a("close", { target: ref(m[2]) })
      : a("window", {
          op: m[1].toLowerCase().replace("switch to", "focus"),
          target: ref(m[2]),
          monitor: 1,
        });
  if ((m = t.match(/^(?:snap|move) (.+?) (?:to (?:the )?)?(left|right)$/i)))
    return a("window", {
      op: m[2].toLowerCase(),
      target: ref(m[1]),
      monitor: 1,
    });
  if (
    (m = t.match(
      /^move (.+?) to (?:my |the )?(?:monitor (\d+)|(first|second|third) monitor)$/i,
    ))
  )
    return a("window", {
      op: "monitor",
      target: ref(m[1]),
      monitor:
        +m[2] || ["", "first", "second", "third"].indexOf(m[3].toLowerCase()),
    });
  const media = (key, level = 0) => a("media", { key, level });
  if (
    (m = s.match(
      /^(?:set |change )?(?:the |my )?volume (?:to )?(\d+)(?:%| percent)?$/,
    ))
  )
    return media("volume", +m[1]);
  if (
    /^(turn (the |my )?volume down|turn down (the |my )?volume|lower (my |the )?volume|make it quieter|quieter|volume down)$/.test(
      s,
    )
  )
    return media("quieter");
  if (
    /^(turn (the |my )?volume up|turn up (the |my )?volume|raise (my |the )?volume|make it louder|louder|volume up)$/.test(
      s,
    )
  )
    return media("louder");
  if (/^(play|pause|play pause|toggle playback)( music)?$/.test(s))
    return media("toggle");
  if ((m = s.match(/^(next|previous|mute|unmute)(?: track| song| audio)?$/)))
    return media(m[1]);
  return null;
}
let cpu = os.cpus();
export function metrics() {
  const now = os.cpus(),
    tot = (x) =>
      x.reduce((s, c) => s + Object.values(c.times).reduce((a, b) => a + b), 0),
    idle = (x) => x.reduce((s, c) => s + c.times.idle, 0);
  const usage = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (1 - (idle(now) - idle(cpu)) / (tot(now) - tot(cpu) || 1)) * 100,
      ),
    ),
  );
  cpu = now;
  return {
    usage,
    ram: Math.round(100 * (1 - os.freemem() / os.totalmem())),
    uptime: Math.floor(os.uptime() / 60),
  };
}
export function system() {
  const { usage, ram, uptime } = metrics(),
    disk = fs.statfsSync(os.homedir());
  return [
    os.cpus()[0]?.model || os.arch(),
    usage +
      "% CPU · " +
      ram +
      "% of " +
      Math.round(os.totalmem() / 2 ** 30) +
      " GB RAM",
    Math.round((disk.bavail * disk.bsize) / 2 ** 30) +
      " GB free on home drive · Up " +
      Math.floor(uptime / 60) +
      "h " +
      (uptime % 60) +
      "m",
  ].join("\n");
}
export async function search(root, term, signal) {
  let todo = [root],
    found = [],
    seen = 0;
  while (todo.length && seen < 10000 && found.length < 30) {
    const dir = todo.shift();
    const entries = await fs.promises.opendir(dir).catch(() => null);
    if (!entries) continue;
    for await (const e of entries) {
      signal.throwIfAborted();
      if (++seen > 10000 || found.length >= 30) break;
      if (e.isSymbolicLink() || e.name.startsWith(".")) continue;
      const file = path.join(dir, e.name);
      if (e.isDirectory()) todo.push(file);
      else if (e.isFile() && e.name.toLowerCase().includes(term.toLowerCase()))
        found.push(path.relative(root, file));
    }
  }
  return (
    (found.join("\n") || "No matches.") +
    (todo.length || seen >= 10000 || found.length >= 30
      ? "\nSearch limit reached."
      : "")
  );
}
export class Store {
  constructor(file) {
    this.db = new DatabaseSync(file);
    this.db.exec(
      "PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS records(k TEXT PRIMARY KEY, v TEXT NOT NULL)",
    );
  }
  get(k, fallback) {
    let r = this.db.prepare("SELECT v FROM records WHERE k=?").get(k);
    return r ? JSON.parse(r.v) : fallback;
  }
  set(k, v) {
    this.db
      .prepare("INSERT OR REPLACE INTO records VALUES (?,?)")
      .run(k, JSON.stringify(v));
  }
  close() {
    this.db.close();
  }
}

// Proposals have a smaller vocabulary than the command line. Even valid JSON
// is an inert preview until the user separately confirms the parsed actions.
export function proposal(text) {
  const raw = JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""),
  );
  const actions = z
    .array(
      z.strictObject({
        id: z.enum(["system", "time", "calc", "timer", "timers"]),
        args: z.record(z.string(), z.unknown()),
      }),
    )
    .min(1)
    .max(5)
    .parse(raw);
  return actions.map(validate);
}
