import { resultRequest } from "./results.mjs";
import { normalizeRequest } from "./routing.mjs";
import { z } from "zod";
import { parse } from "./engine.mjs";
const flag = z.boolean(),
  short = z.string().trim().min(1).max(120),
  line = z.string().trim().min(1).max(180),
  id = z.number().int().positive(),
  range = (a, b) => z.number().int().min(a).max(b);
export const bindings = [
  "Off",
  "Play / pause",
  "Next track",
  "Quieter",
  "Louder",
  "Switch window",
  "Overlay",
  "Dismiss",
];
const mapping = z.enum(bindings);
export const defaults = {
  quick: true,
  welcome: true,
  provider: "Offline",
  model: "",
  fallback: true,
  instantOnly: true,
  base: "http://127.0.0.1:1234/v1",
  vision: false,
  context: 2,
  timeout: 60,
  controlMinutes: 10,
  tokens: 1024,
  privacy: false,
  history: true,
  persist: true,
  allow: [],
  reduce: false,
  eco: false,
  contrast: false,
  accent: "#80e4ff",
  size: 15,
  shortcut: "Control+Shift+Space",
  tray: true,
  notifications: true,
  login: false,
  tts: false,
  voice: "",
  speed: 0,
  mic: "",
  wake: "Aurix",
  threshold: 16,
  conversation: 15,
  camera: "",
  hand: "Either",
  smooth: 55,
  confidence: 65,
  dwell: 450,
  margin: 15,
  fps: 15,
  pointer: false,
  pinch: false,
  scroll: false,
  fist: "Play / pause",
  palm: "Overlay",
  victory: "Switch window",
  audio: true,
};
export const config = z.strictObject({
  quick: flag,
  welcome: flag,
  provider: z.enum(["Offline", "ChatGPT", "Ollama", "Groq", "Compatible"]),
  fallback: flag,
  instantOnly: flag,
  model: z.string().max(200),
  base: z.string().max(400),
  vision: flag,
  context: range(0, 8),
  timeout: range(10, 180),
  controlMinutes: z.literal([2, 5, 10, 20, 30]),
  tokens: range(100, 8192),
  privacy: flag,
  history: flag,
  persist: flag,
  allow: z
    .array(z.enum(["applications", "media", "windows", "microphone", "camera"]))
    .max(8),
  reduce: flag,
  eco: flag,
  contrast: flag,
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  size: range(13, 20),
  shortcut: z.enum([
    "Alt+Space",
    "Control+Shift+Space",
    "Alt+Shift+A",
    "Control+Shift+O",
  ]),
  tray: flag,
  notifications: flag,
  login: flag,
  tts: flag,
  voice: z.string().max(300),
  speed: range(-5, 5),
  mic: z.string().max(300),
  wake: short,
  threshold: range(3, 100),
  conversation: range(0, 90),
  camera: z.string().max(300),
  hand: z.enum(["Either", "Left", "Right"]),
  smooth: range(0, 85),
  confidence: range(40, 95),
  dwell: range(200, 1500),
  margin: range(0, 35),
  fps: range(5, 30),
  pointer: flag,
  pinch: flag,
  scroll: flag,
  fist: mapping,
  palm: mapping,
  victory: mapping,
  audio: flag,
});
export const routine = z.strictObject({
  id,
  name: short,
  steps: z.array(line).min(1).max(12),
  enabled: flag,
  at: z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/),
  key: z.enum([
    "",
    "Control+Alt+1",
    "Control+Alt+2",
    "Control+Alt+3",
    "Control+Alt+4",
  ]),
});
export const plugin = z
  .strictObject({
    id: z.string().regex(/^[a-z][a-z0-9.]{1,60}$/),
    name: short,
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    api: z.literal(1),
    permissions: z.array(z.literal("local")).length(1),
    commands: z
      .array(z.strictObject({ phrase: short, command: line }))
      .min(1)
      .max(20),
  })
  .refine((p) =>
    p.commands.every((x) =>
      ["time", "system", "help", "calc"].includes(parse(x.command)?.id),
    ),
  );
export const memory = z.strictObject({
  kind: z.enum(["fact", "alias"]),
  id,
  name: line,
  value: z.string().max(180),
});
const none = z.null();
const routes = {
  init: none,
  config,
  targets: none,
  controlTask: z.strictObject({
    target: short,
    text: z.string().trim().min(1).max(2000),
  }),
  submit: z.strictObject({
    text: z.string().trim().min(1).max(4096),
    image: z
      .string()
      .max(3500000)
      .regex(/^$|^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
  }),
  cancel: none,
  pause: none,
  clear: none,
  erase: none,
  forget: id,
  save: memory,
  export: none,
  diagnostics: none,
  history: none,
  run: id,
  routine,
  remove: id,
  timer: id,
  install: none,
  plugin: short,
  uninstall: short,
  models: none,
  auth: none,
  revokeText: none,
  logout: none,
  usage: none,
  key: z
    .string()
    .trim()
    .max(4096)
    .regex(/^[ -~]*$/),
  window: z.enum(["min", "max", "close", "overlay", "hide", "quit"]),
  permit: z.enum(["microphone", "camera"]),
  release: z.enum(["microphone", "camera"]),
  screen: none,
  capture: short,
  voices: none,
  listen: z
    .instanceof(Uint8Array)
    .refine((a) => a.length <= 700000 && a.length > 0),
  speak: z.string().min(1).max(1000),
  arm: flag,
  gesture: z.strictObject({
    op: z.enum(["down", "up", "move", "scroll", "fist", "palm", "victory"]),
    x: z.number().min(0).max(1),
    y: z.number().min(-1).max(1),
  }),
  sensor: z.enum([
    "Listening",
    "Wake word",
    "Speaking",
    "Idle",
    "Transcribing",
    "Camera active",
    "Stopped",
  ]),
};
export function message(type, data) {
  if (!Object.hasOwn(routes, type)) throw Error("Unknown request");
  return routes[type].parse(data);
}
export function splitCommands(text) {
  text = normalizeRequest(text);
  // Keep free text intact when the user is dictating a note or copying prose.
  if (
    /^(?:note|add note|take a note|copy|remember|add task|todo|save note)\b/i.test(
      text,
    )
  )
    return [text];
  const parts = text.split(
    /[.!?;,]\s+next[,:]?\s+|(?:[.!?;,]\s+|\s+)(?:and then|then|after that)[,:]?\s+|\s+and\s+(?=(?:open|search|look up|set|start|show|wait|launch|snap|move|calculate|play|pause|mute|unmute|list|add task)\b)/i,
  );
  const result = [];
  for (let part of parts) {
    if (
      result.length &&
      resultRequest(part.trim()) &&
      /^(?:(?:open|launch|start) (?:microsoft )?edge and )?(?:search|google|bing|duckduckgo|find|look up|web search) /i.test(
        result.at(-1),
      )
    ) {
      result[result.length - 1] += " and " + part.trim();
    } else if (
      result.length &&
      /^(?:open|start|launch) (?:microsoft )?edge$/i.test(result.at(-1)) &&
      /^(?:visit|go to|navigate to|open|search) /i.test(part)
    )
      result[result.length - 1] += " and " + part;
    else result.push(part.trim());
  }
  if (result.length > 12) throw Error("Limit requests to 12 steps.");
  return result;
}
export function resolveSteps(steps, last) {
  let browser;
  return steps.map((t) => {
    const a = parse(t, last);
    if (!a) throw Error("Use a supported offline command for each step.");
    if (["launch", "window"].includes(a.id)) last = a.args.target;
    if (a.id === "site" || a.id === "webSearch") {
      if (a.args.browser) browser = a.args.browser;
      else if (browser) a.args.browser = browser;
    }
    return a;
  });
}

// Never let a model create a routine, save memory or close a window.
export function planCommands(raw, last) {
  const text = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  if (!text.startsWith("[")) return null;
  try {
    const actions = resolveSteps(
      z.array(line).min(1).max(5).parse(JSON.parse(text)),
      last,
    );
    if (
      actions.some(
        (a) =>
          ![
            "launch",
            "site",
            "webSearch",
            "folder",
            "settings",
            "zone",
            "calendar",
            "numbers",
            "choose",
            "random",
            "uuid",
            "transform",
            "displays",
            "stopwatch",
            "wait",
            "windows",
            "desktop",
            "system",
            "time",
            "timer",
            "timers",
            "calc",
            "media",
            "window",
          ].includes(a.id),
      )
    )
      throw Error();
    return actions;
  } catch {
    throw Error(
      "The suggested commands were unsupported. No suggested steps ran.",
    );
  }
}
