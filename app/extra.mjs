import { splitResult } from "./results.mjs";
import { randomInt, randomUUID } from "node:crypto";
import { engines, folders, settingsPages, zones } from "./catalog.mjs";
const ops = [
  "count words in",
  "count characters in",
  "uppercase",
  "lowercase",
  "title case",
  "reverse text",
  "sort words",
  "remove duplicates",
  "slugify",
  "encode url",
  "decode url",
];
export function searchURL(engine, query) {
  if (!Object.hasOwn(engines, engine) || !query.trim())
    throw Error("Choose a search service and a query.");
  return new URL("https://" + engines[engine] + encodeURIComponent(query)).href;
}
export function extra(t, a) {
  const s = t.toLowerCase();
  let m;
  const page = s
    .replace(/^open /, "")
    .replace(/ settings$/, "")
    .replace("wi-fi", "wifi");
  if (s.endsWith(" settings") && Object.hasOwn(settingsPages, page))
    return a("settings", { page: settingsPages[page] });
  if (
    (m = s.match(/^(?:open|show) (?:my |the )?(\w+)(?: folder)?$/)) &&
    folders.includes(m[1])
  )
    return a("folder", { name: m[1] });
  if (/^(?:show|list) (?:displays|monitors)$/.test(s)) return a("displays");
  if (
    (m = t.match(
      /^(?:copy to clipboard |copy (.+) to clipboard$|copy: )(.+)?$/i,
    )) &&
    (m[1] || m[2])
  )
    return a("copy", { text: m[1] || m[2] });
  if (
    (m = t.match(
      /^(?:add (?:a )?(?:task|todo)|new task|todo|take a note|note|add note|save note)[: ]+(.+)$/i,
    ))
  )
    return a("record", {
      kind: /\bnote\b/i.test(t.slice(0, -m[1].length)) ? "note" : "task",
      text: m[1],
    });
  if ((m = s.match(/^(?:(?:list|show|read) )?(?:my )?(tasks|todos|notes)$/)))
    return a("records", { kind: m[1] === "notes" ? "note" : "task" });
  if (
    (m = s.match(/^(complete|finish|reopen|remove) (task|note) #?(\d+)$/)) &&
    (m[2] === "task" || m[1] === "remove")
  )
    return a("changeRecord", { kind: m[2], op: m[1], number: +m[3] });
  if ((m = s.match(/^(start|stop|check|reset|lap) (?:the |a )?stopwatch$/)))
    return a("stopwatch", { op: m[1] });
  if (/^(?:cancel|stop) (?:the )?(?:last )?timer$/.test(s))
    return a("cancelTimer");
  if (/^(?:start )?(?:a )?(?:pomodoro|focus session)$/.test(s))
    return a("timer", { label: "Focus session complete", seconds: 1500 });
  if ((m = s.match(/^wait (?:for )?(\d+) (?:second|sec)s?$/)))
    return a("wait", { seconds: +m[1] });
  if (/^(?:search for|find) files? (?:named )?/i.test(t)) return null;
  let edge =
    /^(?:open|launch|start) (?:microsoft )?edge (?:and (?:then )?|to )?/i.test(
      t,
    );
  let q = t.replace(
    /^(?:open|launch|start) (?:microsoft )?edge (?:and (?:then )?|to )?/i,
    "",
  );
  const selection = splitResult(q);
  if (selection) {
    q = selection.text;
    edge ||= selection.edge;
  }
  if (/ (?:in|using|with) (?:microsoft )?edge$/i.test(q)) {
    edge = true;
    q = q.replace(/ (?:in|using|with) (?:microsoft )?edge$/i, "");
  }
  const web = (query, engine = "google", site) =>
    a("webSearch", {
      engine,
      query,
      ...(selection ? { rank: selection.rank } : {}),
      ...(site ? { site } : {}),
      ...(edge ? { browser: "Edge" } : {}),
    });
  if (
    (m = q.match(
      /^search (this site|that site|this website|[\w.-]+\.[a-z]{2,}) for (.+)$/i,
    ))
  )
    return web(
      m[2],
      "google",
      m[1].includes(" ") ? "previous" : m[1].toLowerCase(),
    );
  if (
    (m = q.match(
      /^(?:search (?:on )?)?([a-z]+)(?: search)? (?:for )?(.+)$/i,
    )) &&
    Object.hasOwn(engines, m[1].toLowerCase())
  )
    return web(m[2], m[1].toLowerCase());
  if (
    (m = q.match(
      /^(?:search (?:the (?:internet|web) )?(?:for )?|web search |look up |find (?:me )?(?!files? ))(.+)$/i,
    ))
  ) {
    const tail = m[1].match(/^(.+) (?:on|using) (\w+)$/i);
    if (tail && Object.hasOwn(engines, tail[2].toLowerCase()))
      return web(tail[1], tail[2].toLowerCase());
    return web(m[1]);
  }
  if (
    (m = q.match(
      /^(?:show (?:me )?)?(?:directions to|navigate to|map of) (.+)$/i,
    )) &&
    !m[1].includes("://")
  )
    return a("site", {
      url:
        "https://www.google.com/maps/" +
        (/directions|navigate/i.test(q)
          ? "dir/?api=1&destination="
          : "search/?api=1&query=") +
        encodeURIComponent(m[1]),
      ...(edge ? { browser: "Edge" } : {}),
    });
  if (/^(?:weather (?:in|for)|define|translate) .+/i.test(q)) return web(q);
  if (
    (m = s.match(
      /^(?:what(?:'s| is) (?:the )?|what )?time (?:is it )?in (.+)$/,
    )) &&
    Object.hasOwn(zones, m[1])
  )
    return a("zone", { city: m[1] });
  if ((m = t.match(/^(?:how many )?(days until|date in|what day is) (.+)$/i)))
    return a("calendar", { mode: m[1].toLowerCase(), value: m[2] });
  for (const op of ops)
    if (s.startsWith(op + " "))
      return a("transform", { op, text: t.slice(op.length + 1) });
  if (/^(?:generate (?:a )?)?uuid$/.test(s)) return a("uuid");
  if (/^(?:flip|toss) (?:a )?coin$/.test(s))
    return a("choose", { choices: ["Heads", "Tails"] });
  if (
    (m = t.match(/^(?:choose|pick)(?: between)? (.+)$/i)) &&
    / or |,/.test(m[1])
  )
    return a("choose", { choices: m[1].split(/,\s*| or /i) });
  if (
    (m = s.match(
      /^random (?:number )?(?:between |from )?(\d+)(?: and | to |-| )(\d+)$/,
    ))
  )
    return a("random", { lo: +m[1], hi: +m[2] });
  const math = s.replace(/^(?:what is|calculate) /, "");
  if ((m = math.match(/^([\d.]+)(?:%| percent) (of|off) ([\d.]+)$/)))
    return a("calc", {
      expr: m[3] + "*(" + (m[2] === "off" ? "100-" : "") + m[1] + ")/100",
    });
  if (
    (m = math.match(/^split ([\d.]+) (?:between|among|by) (\d+)(?: people)?$/))
  )
    return a("calc", { expr: m[1] + "/" + m[2] });
  if ((m = math.match(/^(average|sum|square root)(?: of)? ([\d., -]+)$/)))
    return a("numbers", { op: m[1], values: m[2].split(/[, ]+/).map(Number) });
}
export function utility(id, v, now = new Date()) {
  switch (id) {
    case "zone":
      return (
        v.city +
        " · " +
        now.toLocaleString("en-GB", {
          timeZone: zones[v.city],
          dateStyle: "medium",
          timeStyle: "short",
        })
      );
    case "calendar": {
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const label = (d) => d.toLocaleDateString("en-GB", { dateStyle: "full" });
      if (v.mode === "date in") {
        let n = v.value.match(/^(\d{1,5}) days?$/i);
        if (!n) throw Error("Try date in 30 days.");
        today.setDate(today.getDate() + Number(n[1]));
        return label(today);
      }
      let raw = v.value,
        yearless = /^[a-z]+ \d{1,2}$/i.test(raw);
      if (yearless) raw += " " + today.getFullYear();
      if (/^\d{4}-\d\d-\d\d$/.test(raw)) raw += "T00:00:00";
      let d = new Date(raw);
      if (isNaN(d)) throw Error("Use a date like 2027-01-01.");
      if (v.mode === "what day is") return label(d);
      if (yearless && d < today) d.setFullYear(d.getFullYear() + 1);
      return Math.round((d - today) / 86400000) + " days · " + label(d);
    }
    case "transform": {
      const t = v.text,
        w = t.trim().split(/\s+/);
      switch (v.op) {
        case "count words in":
          return w.length + " words";
        case "count characters in":
          return [...t].length + " characters";
        case "uppercase":
          return t.toUpperCase();
        case "lowercase":
          return t.toLowerCase();
        case "title case":
          return t
            .toLowerCase()
            .replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase());
        case "reverse text":
          return [...t].reverse().join("");
        case "sort words":
          return w.sort((a, b) => a.localeCompare(b)).join(" ");
        case "remove duplicates":
          return [...new Set(w)].join(" ");
        case "slugify":
          return (
            t
              .toLowerCase()
              .replace(/[^\p{L}\p{N}]+/gu, "-")
              .replace(/^-|-$/g, "") || "No letters or digits."
          );
        case "encode url":
          return encodeURIComponent(t);
        case "decode url":
          return decodeURIComponent(t);
      }
      break;
    }
    case "uuid":
      return randomUUID();
    case "choose":
      return v.choices[randomInt(v.choices.length)];
    case "random":
      if (v.hi < v.lo) throw Error("Put the smaller number first.");
      return String(randomInt(v.lo, v.hi + 1));
    case "numbers": {
      const total = v.values.reduce((a, b) => a + b, 0);
      if (v.op === "square root" && (v.values.length !== 1 || total < 0))
        throw Error("Use one nonnegative number.");
      return String(
        v.op === "square root"
          ? Math.sqrt(total)
          : v.op === "average"
            ? total / v.values.length
            : total,
      );
    }
  }
  throw Error("Unsupported utility.");
}
