import { drive } from "./control.mjs";
import { lookup } from "./lookup.mjs";
import { desktopRequest, marker, browserURI } from "./routing.mjs";
import { utility, searchURL } from "./extra.mjs";
let lastSite = "",
  watchStart = null,
  elapsed = 0;
function trustKey() {
  return JSON.stringify([c.provider, endpoint(c), c.model]);
}
function textAllowed() {
  return c.provider !== "Offline" && db.get("textConsent", null) === trustKey();
}
import {
  app,
  clipboard,
  BrowserWindow,
  Tray,
  Menu,
  shell,
  screen,
  ipcMain,
  dialog,
  safeStorage,
  globalShortcut,
  session,
  Notification,
  desktopCapturer,
} from "electron";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { ZodError } from "zod";
import {
  parse,
  proposal,
  permission,
  registry,
  validate,
  Store,
  help,
  calculate,
  search,
  system,
  metrics,
} from "./engine.mjs";
import {
  config,
  defaults,
  message,
  plugin,
  routine,
  memory,
  splitCommands,
  resolveSteps,
  planCommands,
} from "./schema.mjs";
import { instantModel, canRetry } from "./routing.mjs";
import { Bridge, launch } from "./native.mjs";
import { authorize, shared, models, ask, endpoint } from "./provider.mjs";
const win32 = process.platform === "win32",
  native = new Bridge(),
  speech = new Bridge(),
  pointer = new Bridge();
const html = path.join(__dirname, "index.html"),
  icon = path.join(__dirname, "icon.png");
let multi = false,
  win,
  tray,
  db,
  c,
  overlay = false,
  previous,
  quitting = false,
  active,
  paused = false,
  accountBusy = false,
  last = "",
  sensor = "Idle",
  armed = false,
  turns = [],
  chat = [],
  history = [],
  facts = [],
  routines = [],
  plugins = [],
  timers = [],
  error = "",
  grants = new Set(),
  sources = new Set(),
  lastTick = "",
  lastGesture = 0;
app.setName("AURIX");
if (win32 && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => show());
  app
    .whenReady()
    .then(start)
    .catch((e) => {
      dialog.showErrorBox("AURIX could not start", e.message);
      app.quit();
    });
}
const send = (kind, value) => {
  if (win && !win.isDestroyed()) win.webContents.send("event", kind, value);
};
const vault = {
  get(k) {
    const s = db.get("secret:" + k, null);
    if (!s) return null;
    try {
      return JSON.parse(safeStorage.decryptString(Buffer.from(s, "base64")));
    } catch {
      return null;
    }
  },
  put(k, v) {
    if (v == null) {
      db.set("secret:" + k, null);
      return;
    }
    if (
      !safeStorage.isEncryptionAvailable() ||
      (!win32 && safeStorage.getSelectedStorageBackend() === "basic_text")
    )
      throw Error("Protected Windows credential storage is unavailable.");
    db.set(
      "secret:" + k,
      safeStorage.encryptString(JSON.stringify(v)).toString("base64"),
    );
  },
};
function state() {
  let p = vault.get("profile"),
    key = false;
  if (["Groq", "Compatible"].includes(c.provider))
    try {
      key = !!vault.get("key:" + endpoint(c));
    } catch {}
  return {
    c,
    textAllowed: textAllowed(),
    multi,
    overlay,
    history,
    facts,
    routines,
    plugins,
    timers,
    chat,
    armed,
    sensor,
    paused,
    busy: !!active,
    error,
    win32,
    key,
    version: app.getVersion(),
    account: p?.email,
    sharing: shared(p?.scope),
    grants: [...grants],
  };
}
function sync() {
  send("state", state());
  menu();
}
function log(action, result = "Done") {
  if (!c.history) return;
  history = [{ action, result, at: Date.now() }, ...history].slice(0, 100);
  db.set("history", history);
}
function remember() {
  db.set("facts", c.persist ? facts : []);
}
function show(page) {
  if (!win) return;
  if (overlay) toggle(false);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  if (page) send("navigate", page);
}
function toggle(on = !overlay) {
  if (on === overlay) return;
  if (win.isMaximized()) win.unmaximize();
  if (on) {
    previous = win.getBounds();
    const d = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint(),
    ).workArea;
    let b = db.get("float", { x: d.x + d.width - 452, y: d.y + 40 });
    if (
      !screen
        .getAllDisplays()
        .some(
          ({ workArea: a }) =>
            b.x >= a.x &&
            b.y >= a.y &&
            b.x + 420 <= a.x + a.width &&
            b.y + 300 <= a.y + a.height,
        )
    )
      b = { x: d.x + 28, y: d.y + 28 };
    win.setMinimumSize(380, 200);
    win.setBounds({
      x: b.x,
      y: b.y,
      width: 420,
      height: chat.length ? 360 : 222,
    });
  } else {
    db.set("float", win.getBounds());
    win.setMinimumSize(900, 620);
    win.setBounds(previous);
  }
  overlay = on;
  win.setAlwaysOnTop(on);
  win.show();
  sync();
}
function menu() {
  if (!tray) return;
  tray.setToolTip("AURIX · " + (armed ? "AirTouch active · " : "") + sensor);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open AURIX", click: () => show() },
      { label: "Floating assistant", click: () => toggle() },
      {
        label: grants.has("microphone") ? "Stop listening" : "Listen once",
        enabled: !c.privacy,
        click: () => {
          show();
          send("control", "mic");
        },
      },
      {
        label: armed ? "Stop AirTouch" : "Set up AirTouch",
        enabled: !c.privacy,
        click: () => (armed ? emergency() : show("AirTouch")),
      },
      {
        label: "Privacy mode",
        type: "checkbox",
        checked: c.privacy,
        click: () => settings({ ...c, privacy: !c.privacy }),
      },
      { label: "Recent activity", click: () => show("Activity") },
      { label: "Settings", click: () => show("Settings") },
      { type: "separator" },
      { label: "Exit", click: () => app.quit() },
    ]),
  );
}
function shortcuts() {
  globalShortcut.unregisterAll();
  let failed = [];
  function bind(k, fn) {
    try {
      if (!globalShortcut.register(k, fn)) failed.push(k);
    } catch {
      failed.push(k);
    }
  }
  bind(c.shortcut, () => {
    if (overlay && win.isVisible()) {
      emergency();
      win.hide();
    } else if (overlay) win.show();
    else toggle(true);
  });
  bind("Control+Shift+F12", emergency);
  bind("Control+Shift+M", () => {
    show();
    send("control", "mic");
  });
  for (let r of routines) if (r.key && r.enabled) bind(r.key, () => trigger(r));
  error = failed.length ? "Shortcut unavailable · " + failed.join(", ") : "";
}
function release() {
  if (pointer.child) pointer.call("up").catch(() => {});
  armed = false;
}
function emergency() {
  active?.abort();
  paused = false;
  grants.clear();
  sources.clear();
  release();
  sensor = "Idle";
  send("control", "stop");
  sync();
}
function settings(next) {
  if (
    armed &&
    ["pointer", "pinch", "palm", "fist", "victory", "scroll"].some(
      (k) => next[k] !== c[k],
    )
  )
    release();
  if (
    (next.privacy && !c.privacy) ||
    (c.vision && !next.vision) ||
    next.instantOnly !== c.instantOnly ||
    next.provider !== c.provider ||
    next.base !== c.base ||
    next.model !== c.model ||
    c.allow.some((x) => !next.allow.includes(x))
  ) {
    emergency();
    turns = [];
  }
  if (
    next.provider !== c.provider ||
    next.base !== c.base ||
    next.model !== c.model
  )
    db.set("textConsent", null);
  if (next.privacy && !c.privacy) {
    chat = [];
    last = "";
    lastSite = "";
  }
  if (!next.history) {
    history = [];
    db.set("history", []);
  }
  if (!next.persist && c.persist) {
    facts = [];
    db.set("facts", []);
    db.set("task", []);
    db.set("note", []);
  }
  if (next.login !== c.login && win32)
    app.setLoginItemSettings({ openAtLogin: next.login });
  const rebind = c.shortcut !== next.shortcut;
  c = next;
  db.set("settings", c);
  if (rebind) shortcuts();
  sync();
}
async function confirm(title, detail, always = false) {
  if (armed) {
    release();
    sync();
  }
  if (!win.isVisible()) win.show();
  send("phase", "Awaiting confirmation");
  const { response } = await dialog.showMessageBox(win, {
    type: "question",
    title: "AURIX · Permission",
    message: title,
    detail,
    buttons: always
      ? ["Deny", "Allow once", "Always allow"]
      : ["Deny", "Allow once"],
    cancelId: 0,
    defaultId: 0,
    noLink: true,
  });
  send("phase", active ? "Executing" : "Idle");
  if (!response) throw Error("Permission denied.");
  return response === 2;
}
async function permit(cap) {
  if (c.privacy) throw Error("Turn off privacy mode first.");
  if (
    !c.allow.includes(cap) &&
    (await confirm(
      "Allow " + cap + " access?",
      "Local processing for this session. Stop at any time with Ctrl + Shift + F12.",
      true,
    ))
  )
    settings({ ...c, allow: [...c.allow, cap] });
  if (c.privacy) throw Error("Privacy mode is on.");
  grants.add(cap);
  sync();
}
async function execute(a, signal, quick = false) {
  a = validate(a);
  const { id, args: v } = a,
    r = registry[id],
    decision = permission(a, c.allow, quick);
  if (decision !== "run") {
    const persist = await confirm(
      r.name + "?",
      r.description + "\n" + Object.values(v).join("  ·  "),
      decision === "ask",
    );
    signal.throwIfAborted();
    if (persist) settings({ ...c, allow: [...c.allow, r.permission] });
  }
  signal.throwIfAborted();
  send("phase", "Executing");
  const limit = AbortSignal.any([signal, AbortSignal.timeout(r.timeout)]);
  const result = await perform(id, v, limit);
  signal.throwIfAborted();
  log(r.name);
  if (id === "launch" || id === "window") last = v.target;
  return r.output.parse(result);
}
async function perform(id, v, signal) {
  switch (id) {
    case "webSearch": {
      const domain = v.site === "previous" ? lastSite : v.site;
      if (v.site && !domain)
        throw Error("Open a website first or include the domain.");
      const query = (domain ? "site:" + domain + " " : "") + v.query;
      const url = searchURL(v.engine, query);
      if (v.browser && !win32)
        throw Error("Microsoft Edge routing requires Windows.");
      const prefix = v.browser ? "microsoft-edge:" : "";
      if (v.rank) {
        if (c.privacy) throw Error("Privacy mode blocks result lookups.");
        const target = await lookup(v.engine, url, v.rank, signal);
        signal.throwIfAborted();
        if (target) {
          await shell.openExternal(prefix + target);
          lastSite = new URL(target).hostname;
          return (
            "Opened result #" + v.rank + " for “" + query + "” · " + lastSite
          );
        }
        await shell.openExternal(prefix + url);
        return (
          "Couldn’t verify result #" +
          v.rank +
          ". Opened " +
          v.engine +
          " results for “" +
          query +
          "” instead."
        );
      }
      await shell.openExternal(prefix + url);
      return (
        "Opened " +
        v.engine +
        " results for “" +
        query +
        "”" +
        (v.browser ? " in Edge." : ".")
      );
    }
    case "folder": {
      if (await shell.openPath(app.getPath(v.name)))
        throw Error("Folder unavailable.");
      return "Opened " + v.name + ".";
    }
    case "copy":
      clipboard.writeText(v.text);
      return "Copied to clipboard.";
    case "displays":
      return screen
        .getAllDisplays()
        .map(
          (d, i) =>
            "Display " +
            (i + 1) +
            " · " +
            Math.round(d.size.width * d.scaleFactor) +
            " × " +
            Math.round(d.size.height * d.scaleFactor) +
            " · " +
            Math.round(d.scaleFactor * 100) +
            "%",
        )
        .join("\n");
    case "wait":
      await delay(v.seconds * 1000, null, { signal });
      return "Waited " + v.seconds + "s.";
    case "cancelTimer": {
      if (!timers.length) return "No running timers.";
      const timer = timers.pop();
      db.set("timers", timers);
      return "Cancelled " + timer.label + ".";
    }
    case "stopwatch": {
      const now = performance.now();
      if (v.op === "reset") {
        elapsed = 0;
        watchStart = null;
      }
      if (v.op === "start" && watchStart === null) watchStart = now;
      if (v.op === "stop" && watchStart !== null) {
        elapsed += now - watchStart;
        watchStart = null;
      }
      const sec =
        (elapsed + (watchStart === null ? 0 : now - watchStart)) / 1000;
      return (
        (v.op === "lap" ? "Lap" : watchStart === null ? "Stopped" : "Running") +
        " · " +
        Math.floor(sec / 60) +
        "m " +
        (sec % 60).toFixed(2) +
        "s"
      );
    }
    case "record":
    case "records":
    case "changeRecord": {
      if (!c.persist) throw Error("Enable persistent memory first.");
      const items = db.get(v.kind, []);
      if (id === "record") {
        if (items.length >= 200) throw Error("Remove an item first.");
        items.push({ text: v.text, done: false });
      }
      if (id === "changeRecord") {
        const item = items[v.number - 1];
        if (!item) throw Error("Check the item number.");
        if (v.op === "remove") {
          await confirm("Remove " + v.kind + "?", item.text);
          signal.throwIfAborted();
          items.splice(v.number - 1, 1);
        } else item.done = v.op !== "reopen";
      }
      db.set(v.kind, items);
      return (
        items
          .map((x, i) => i + 1 + ". " + (x.done ? "✓ " : "") + x.text)
          .join("\n") || "No " + v.kind + "s."
      );
    }
    case "calendar":
    case "zone":
    case "choose":
    case "random":
    case "uuid":
    case "numbers":
    case "transform":
      return utility(id, v);
    case "help":
      return help;
    case "time":
      return new Date().toLocaleString(undefined, {
        dateStyle: "full",
        timeStyle: "short",
      });
    case "system":
      return (
        system() +
        (win32
          ? "\n" +
            (await native.call("status").catch(() => "Power data unavailable."))
          : "")
      );
    case "calc":
      return calculate(v.expr);
    case "remember":
      if (!c.persist) throw Error("Persistent memory is off.");
      facts.unshift({ id: Date.now(), kind: "fact", name: v.text, value: "" });
      remember();
      return "Saved to Memory.";
    case "recall":
      return (
        facts
          .filter((x) => x.kind === "fact")
          .map((x) => x.name)
          .join("\n") || "No saved facts."
      );
    case "timer": {
      if (timers.length >= 100)
        throw Error("Remove a timer before adding more.");
      const due = Date.now() + v.seconds * 1000;
      timers.push({ id: Date.now(), due, label: v.label });
      db.set("timers", timers);
      return (
        v.label +
        " · " +
        v.seconds +
        " seconds from now, at " +
        new Date(due).toLocaleTimeString() +
        "."
      );
    }
    case "timers":
      return (
        timers
          .map((x) => x.label + " · " + new Date(x.due).toLocaleString())
          .join("\n") || "No timers running."
      );
    case "launch":
      return launch(v.target, signal);
    case "site":
      if (v.browser === "Edge" && !win32)
        throw Error("Microsoft Edge routing requires Windows.");
      await shell.openExternal(browserURI(v));
      lastSite = new URL(v.url).hostname;
      if (v.browser) return "Sent " + v.url + " to Microsoft Edge.";
      return "Sent to your browser.";
    case "settings":
      if (!win32) throw Error("Requires Windows.");
      await shell.openExternal("ms-settings:" + v.page);
      return "Settings requested.";
    case "file":
    case "search": {
      const { filePaths } = await dialog.showOpenDialog(win, {
        properties: [id === "file" ? "openFile" : "openDirectory"],
        filters:
          id === "file"
            ? [
                {
                  name: "Documents and images",
                  extensions: ["pdf", "png", "jpg", "txt", "webp", "jpeg"],
                },
              ]
            : [],
      });
      const file = filePaths[0];
      signal.throwIfAborted();
      if (!file) throw Error("Selection cancelled.");
      if (id === "search") return search(file, v.term, signal);
      if (!/\.(pdf|png|jpe?g|txt|webp)$/i.test(file))
        throw Error("Choose a supported document.");
      const err = await shell.openPath(file);
      if (err) throw Error("No app could open this document.");
      return "Opened " + path.basename(file);
    }
    case "media":
      if (!c.audio) throw Error("Enable media controls in Integrations.");
  }
  return native.call(id, v);
}
async function inference(text, image, signal, mode = "chat") {
  if (c.privacy) throw Error("Privacy mode blocks AI requests.");
  const dest = endpoint(c);
  if (c.provider === "ChatGPT" && c.instantOnly) {
    const selected = instantModel(
      await models(
        c,
        vault,
        AbortSignal.any([signal, AbortSignal.timeout(18000)]),
      ),
    );
    signal.throwIfAborted();
    if (!selected)
      throw Error(
        "Instant is unavailable for this ChatGPT connection. No prompt sent. Check Settings → Intelligence.",
      );
    if (selected.id !== c.model) {
      c = { ...c, model: selected.id, vision: false };
      db.set("settings", c);
      turns = [];
      sync();
    }
  }
  if (!c.model) throw Error("Select a model under Settings → Intelligence.");
  const input = [
    ...(c.context ? turns.slice(-2 * c.context) : []),
    { role: "user", content: text },
  ];
  const detail =
    dest +
    " · " +
    c.model +
    "\n" +
    (image ? "Includes the previewed image.\n" : "") +
    "Plan limits or API charges may apply.\n\n" +
    input.map((x) => x.role + " · " + x.content).join("\n");
  if ((image || !textAllowed()) && detail.length > 6500)
    throw Error(
      "Too much context to preview. Clear this session or lower the context limit.",
    );
  if (image) await confirm("Share this image with " + c.provider + "?", detail);
  else if (!textAllowed()) {
    const key = trustKey();
    const remember = await confirm(
      "Send text to " + c.provider + "?",
      "Always allow includes future typed and spoken AI requests, fallback and recent AI context for this model. Revoke in Privacy.\n\n" +
        detail,
      true,
    );
    signal.throwIfAborted();
    if (remember) db.set("textConsent", key);
  }
  signal.throwIfAborted();
  send("phase", "Receiving");
  const result = await ask(
    c,
    vault,
    input,
    image,
    AbortSignal.any([signal, AbortSignal.timeout(c.timeout * 1000)]),
    (t) => {
      const prefix = t.trimStart();
      if (
        mode === "suggest" ||
        (mode === "route" &&
          (marker.startsWith(prefix) || prefix.startsWith(marker)))
      )
        return;
      send("delta", t);
    },
    mode,
  );
  signal.throwIfAborted();
  if (
    mode !== "suggest" &&
    !(mode === "route" && result.trimStart().startsWith(marker))
  )
    turns = [
      ...input,
      { role: "assistant", content: result.slice(0, 2000) },
    ].slice(-16);
  log("AI · " + c.provider);
  return result;
}
let targets = new Set();
async function controlTask(task, id, signal) {
  const desktop = id === "desktop";
  if (!win32 || (!desktop && !targets.delete(id)))
    throw Error("Select an open Windows app again.");
  targets.clear();
  if (
    c.privacy ||
    c.provider === "Offline" ||
    !c.model ||
    (!c.vision && c.provider !== "Ollama")
  )
    throw Error(
      "Select an image-capable model and enable image requests in Intelligence.",
    );
  if (!globalShortcut.isRegistered("Control+Shift+F12") || error)
    throw Error(
      "Resolve shortcut conflicts first so Ctrl + Shift + F12 can stop control.",
    );
  const helper = new Bridge();
  const cfg = { ...c };
  let strip,
    run,
    hidden = false;
  const kill = () => helper.child?.kill();
  try {
    const primary = screen.getPrimaryDisplay();
    const displays = [
      primary,
      ...screen.getAllDisplays().filter((d) => d.id !== primary.id),
    ];
    let monitor = 0;
    const title = desktop
      ? "Entire desktop · " + displays.length + " display(s)"
      : await helper.call("bind", { target: id.split(":")[1] }).catch(() => {
          throw Error(
            "Unsupported window. Try Notepad, Paint, Word, Edge or Chrome.",
          );
        });
    if (
      cfg.provider === "ChatGPT" &&
      cfg.instantOnly &&
      instantModel(
        await models(
          cfg,
          vault,
          AbortSignal.any([signal, AbortSignal.timeout(18000)]),
        ),
      )?.id !== cfg.model
    )
      throw Error("Reload your Instant model in Intelligence.");
    signal.throwIfAborted();
    await confirm(
      desktop
        ? "Control the entire desktop for one message?"
        : "Control this window for one message?",
      title +
        "\n\n" +
        task +
        "\n\nAURIX can move, click, scroll and type without further prompts. It sends this task, recent actions and repeated screenshots of " +
        (desktop
          ? "your screens, including other visible apps"
          : "this window") +
        " to " +
        cfg.provider +
        " · " +
        cfg.model +
        " (" +
        endpoint(cfg) +
        "). Usage limits or charges may apply. Close sensitive content first. Clicks can change data. Keep your mouse and keyboard idle while AURIX works.\n\nStop with Ctrl + Shift + F12. No step limit. Ends after " +
        cfg.controlMinutes +
        " minutes.",
    );
    signal.throwIfAborted();
    run = AbortSignal.any([
      signal,
      AbortSignal.timeout(cfg.controlMinutes * 60000),
    ]);
    run.addEventListener("abort", kill, { once: true });
    const area = screen.getPrimaryDisplay().workArea;
    strip = new BrowserWindow({
      x: area.x + Math.round((area.width - 342) / 2),
      y: area.y + 4,
      width: 342,
      height: 40,
      frame: false,
      resizable: false,
      show: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      backgroundColor: "#101923",
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    strip.webContents.on("will-navigate", (e) => {
      e.preventDefault();
      emergency();
    });
    strip.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    await strip.loadURL(
      "data:text/html;charset=utf-8," +
        encodeURIComponent(
          '<style>body{margin:0;background:#101923}a{display:flex;justify-content:space-between;padding:0 14px;font:14px/40px system-ui;color:#eaf6ff;text-decoration:none}b{color:#8fdef0}</style><a href="about:blank"><b>AURIX · Controlling</b>■ Stop &nbsp; Ctrl + Shift + F12</a>',
        ),
    );
    run.throwIfAborted();
    if (!desktop) await helper.call("activate");
    win.hide();
    hidden = true;
    strip.showInactive();
    const guard = () => {
      run.throwIfAborted();
      if (
        c.privacy ||
        !globalShortcut.isRegistered("Control+Shift+F12") ||
        !strip.isVisible()
      )
        throw Error("Control stopped.");
    };
    const result = await drive({
      task,
      desktop,
      refresh: async () => {
        await delay(500, null, { signal: run });
        guard();
        await helper.call("checkIdle");
      },
      signal: run,
      capture: async () => {
        await delay(550, null, { signal: run });
        guard();
        const display = displays[monitor];
        const bounds = display.bounds;
        const center = desktop
          ? screen.dipToScreenPoint({
              x: bounds.x + Math.floor(bounds.width / 2),
              y: bounds.y + Math.floor(bounds.height / 2),
            })
          : {};
        const [w, h] = (
          await helper.call(desktop ? "observeDesktop" : "observe", center)
        )
          .split("x")
          .map(Number);
        const scale = Math.min(1, 1440 / w, 1000 / h);
        const all = await desktopCapturer.getSources({
          types: [desktop ? "screen" : "window"],
          thumbnailSize: {
            width: Math.round(w * scale),
            height: Math.round(h * scale),
          },
        });
        const source = desktop
          ? all.find((s) => s.display_id === String(display.id)) ||
            (displays.length === 1 && all.length === 1 ? all[0] : null)
          : all.find((s) => s.id === id);
        const img = source?.thumbnail;
        if (!img || img.isEmpty())
          throw Error(
            desktop
              ? "Display capture unavailable. Check your monitor connection."
              : "Window unavailable.",
          );
        const size = img.getSize();
        if (Math.abs(((size.width / size.height) * h) / w - 1) > 0.05)
          throw Error(
            "Capture dimensions changed. Check display scaling and try again.",
          );
        await helper.call("checkFrame");
        guard();
        return "data:image/jpeg;base64," + img.toJPEG(82).toString("base64");
      },
      predict: (content, image) =>
        ask(
          cfg,
          vault,
          [
            {
              role: "user",
              content: desktop
                ? JSON.stringify({
                    ...JSON.parse(content),
                    display: monitor + 1,
                    totalDisplays: displays.length,
                  })
                : content,
            },
          ],
          image,
          AbortSignal.any([run, AbortSignal.timeout(cfg.timeout * 1000)]),
          () => {},
          desktop ? "desktop" : "control",
        ),
      dispatch: async (op, args) => {
        guard();
        if (desktop && op === "display") {
          if (args.number > displays.length)
            throw Error("Requested display is unavailable.");
          monitor = args.number - 1;
          return;
        }
        if (desktop && op === "openApp") {
          await helper.call("checkFrame");
          guard();
          await launch(
            args.name === "Edge" ? "Microsoft Edge" : args.name,
            run,
          );
          await delay(800, null, { signal: run });
          return;
        }
        await helper.call(op, args, 3000);
      },
    });
    run.throwIfAborted();
    log(desktop ? "Desktop control" : "Window control");
    return result;
  } catch (e) {
    if (run?.aborted && !signal.aborted)
      throw Error(
        "Reached the " +
          cfg.controlMinutes +
          "-minute computer control timer. Change the timer beside the window selector.",
      );
    throw e;
  } finally {
    run?.removeEventListener("abort", kill);
    helper.stop();
    if (strip && !strip.isDestroyed()) strip.destroy();
    if (hidden && !quitting) show("Assistant");
  }
}

async function submit({ text, image = "" }, selected, target) {
  if (active || accountBusy)
    throw Error("Finish or cancel the current request.");
  if (/^(cancel|stop)$/i.test(text) && !selected) {
    emergency();
    return;
  }
  const controller = (active = new AbortController()),
    signal = controller.signal;
  paused = false;
  chat.push({ text, reply: "", time: Date.now() });
  chat = chat.slice(-24);
  if (overlay) win.setSize(420, 360);
  sync();
  send("phase", "Interpreting");
  let current = chat.at(-1),
    action = "Request";
  try {
    if (target === "desktop") {
      // A standalone search has a dedicated executor. Do not send screenshots
      // or depend on mouse coordinates to open a result.
      const parts = splitCommands(text);
      if (
        parts.length === 1 &&
        /^(?:(?:open|launch|start) (?:microsoft )?edge and )?(?:search|google|bing|duckduckgo|look up|web search|find) /i.test(
          parts[0],
        )
      ) {
        const searchAction = parse(parts[0]);
        if (searchAction?.id === "webSearch") {
          action = "Web search";
          current.reply = await execute(searchAction, signal, c.quick);
          return;
        }
      }
    }
    // A named destination needs no screen capture or coordinate guesses.
    if (
      !selected &&
      !image &&
      (target === "desktop" ||
        /(?:using|with|via) (?:the )?(?:ai|chatgpt)[.!?]?$/i.test(text))
    ) {
      const site =
        /^(?:open|visit|go to|browse to|navigate to|head to|launch|start) /i.test(
          text,
        )
          ? parse(text)
          : null;
      if (site?.id === "site") {
        action = "Open website";
        let matched = false;
        if (!c.privacy && c.provider !== "Offline" && c.model) {
          try {
            const reply = await inference(text, "", signal, "route");
            const steps = reply.trim().startsWith(marker)
              ? planCommands(reply.trim().slice(marker.length), last)
              : null;
            matched =
              steps?.length === 1 &&
              steps[0].id === "site" &&
              new URL(steps[0].args.url).href === new URL(site.args.url).href;
          } catch (e) {
            if (signal.aborted || e.message === "Permission denied.") throw e;
          } finally {
            send("delta", "");
          }
        }
        signal.throwIfAborted();
        const result = await execute(site, signal, c.quick);
        current.reply =
          (matched
            ? "AI matched the address. "
            : "Used the address from your message. ") + result;
        return;
      }
    }
    if (target) {
      action = target === "desktop" ? "Desktop control" : "Window control";
      current.reply = await controlTask(text, target, signal);
      return;
    }
    const lower = text.toLowerCase(),
      r = selected || routines.find((x) => x.name.toLowerCase() === lower);
    const alias = facts.find(
      (x) => x.kind === "alias" && x.name.toLowerCase() === lower,
    );
    const ext = plugins.find(
      (p) =>
        p.enabled && p.commands.some((k) => k.phrase.toLowerCase() === lower),
    );
    const command =
      alias?.value ||
      ext?.commands.find((k) => k.phrase.toLowerCase() === lower)?.command ||
      text;
    let actions = [];
    const fallback =
      c.fallback &&
      !r &&
      !alias &&
      !ext &&
      !image &&
      !c.privacy &&
      c.provider !== "Offline" &&
      !/^suggest steps for /i.test(text);
    const direct = desktopRequest(text);
    async function interpret() {
      const result = await inference(text, "", signal, "route");
      send("delta", "");
      const reply = result.trim();
      const tagged = reply.startsWith(marker);
      const steps = tagged
        ? planCommands(reply.slice(marker.length), last)
        : null;
      if (tagged && !steps)
        throw Error("Invalid action plan. No commands ran.");
      if (!steps) {
        current.reply = result;
        return [];
      }
      if (
        !direct ||
        !c.quick ||
        steps.some(
          (step) =>
            ![
              "time",
              "system",
              "zone",
              "calendar",
              "calc",
              "numbers",
              "choose",
              "random",
              "transform",
              "timer",
              "timers",
              "displays",
              "uuid",
            ].includes(step.id),
        )
      )
        await confirm(
          "Run this interpreted request?",
          steps
            .map((a) => registry[a.id].name + " · " + JSON.stringify(a.args))
            .join("\n"),
        );
      signal.throwIfAborted();
      return steps;
    }
    if (!image && /^suggest steps for /i.test(text)) {
      const result = await inference(text.slice(18), "", signal, "suggest");
      send("delta", "");
      try {
        actions = proposal(result);
      } catch {
        throw Error(
          "No safe plan available. Try requesting timers, arithmetic, time or system status.",
        );
      }
      await confirm(
        "Run these AI suggestions?",
        actions
          .map((a) => registry[a.id].name + " · " + JSON.stringify(a.args))
          .join("\n"),
      );
      signal.throwIfAborted();
    } else if (!image) {
      if (r) {
        if (!r.enabled) throw Error("Routine disabled.");
        actions = resolveSteps(r.steps, last);
      } else {
        const parts = splitCommands(command);
        if (parts.length === 1) {
          const a = parse(parts[0], last);
          if (a) actions = [a];
          else if (alias) throw Error("Alias needs a local command.");
        } else
          try {
            actions = resolveSteps(parts, last);
          } catch (e) {
            if (
              !fallback ||
              e.message !== "Use a supported offline command for each step."
            )
              throw e;
          }
      }
    }
    let interpreted = false;
    if (!actions.length && fallback) {
      interpreted = true;
      actions = await interpret();
    } else if (!actions.length && direct && !image) {
      throw Error(
        "No matching local command. Enable automatic AI fallback with a connected provider to interpret it.",
      );
    } else if (!actions.length)
      current.reply = await inference(text, image, signal);
    if (actions.length) {
      multi = actions.length > 1;
      sync();
      for (let i = 0; i < actions.length; i++) {
        const step = actions[i];
        while (paused) await delay(100, null, { signal });
        action = registry[step.id].name;
        try {
          current.reply +=
            (current.reply ? "\n" : "") +
            (await execute(
              step,
              signal,
              interpreted || (c.quick && !selected && !r),
            ));
        } catch (e) {
          if (
            !fallback ||
            interpreted ||
            i !== 0 ||
            signal.aborted ||
            !canRetry(e)
          )
            throw e;
          interpreted = true;
          actions = await interpret();
          multi = actions.length > 1;
          i = -1;
          continue;
        }
        sync();
        if (actions.length > 1) await delay(420, null, { signal });
      }
      if (ext) log("Plugin · " + ext.name);
      if (r) log("Routine · " + r.name);
    }
    if (c.tts && !signal.aborted) send("read", current.reply.slice(0, 1000));
  } catch (e) {
    current.failed = true;
    current.reply +=
      (current.reply ? "\n" : "") +
      (signal.aborted ? "Cancelled." : explain(e));
    log(action, signal.aborted ? "Cancelled" : "Stopped");
  } finally {
    active = null;
    multi = false;
    paused = false;
    send("phase", current.failed ? "Stopped" : "Idle");
    sync();
  }
}
function trigger(r) {
  if (active || accountBusy || c.privacy) {
    log("Routine · " + r.name, "Skipped");
    sync();
    return;
  }
  submit({ text: r.name }, r).catch(() => {});
}
function tick() {
  const now = new Date(),
    time = now.toTimeString().slice(0, 5);
  if (time !== lastTick) {
    lastTick = time;
    for (const r of routines)
      if (r.enabled && r.at === time) {
        const stamp = "ran:" + r.id;
        if (db.get(stamp, "") !== now.toDateString()) {
          db.set(stamp, now.toDateString());
          trigger(r);
        }
      }
  }
  const expired = timers.filter((t) => t.due <= Date.now());
  if (expired.length) {
    timers = timers.filter((t) => t.due > Date.now());
    db.set("timers", timers);
    for (let t of expired) {
      log("Timer", "Elapsed");
      chat.push({ text: "Reminder", reply: t.label, time: Date.now() });
      if (c.notifications && Notification.isSupported())
        new Notification({
          title: "AURIX · Timer",
          body: t.label,
          icon,
        }).show();
      else show("Assistant");
    }
    chat = chat.slice(-24);
    sync();
  }
}
function explain(e) {
  return e instanceof ZodError
    ? "Invalid value. Check the command or settings range."
    : e.name === "TimeoutError"
      ? "Request timed out."
      : e.message || "Operation failed.";
}
async function gesture({ op, x, y }) {
  if (!armed || c.privacy || !grants.has("camera")) return;
  if (op === "up" || (op === "down" && c.pinch && c.pointer))
    return pointer.call(op);
  if (op === "move" && c.pointer && y >= 0) {
    const d = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint(),
    ).bounds;
    return pointer.call(
      "move",
      screen.dipToScreenPoint({
        x: Math.round(d.x + x * (d.width - 1)),
        y: Math.round(d.y + y * (d.height - 1)),
      }),
    );
  }
  if (op === "scroll" && c.scroll)
    return pointer.call("scroll", { y: Math.sign(y) * 120 });
  if (
    !["fist", "palm", "victory"].includes(op) ||
    Date.now() - lastGesture < 900
  )
    return;
  lastGesture = Date.now();
  const b = c[op];
  if (b === "Overlay") {
    if (!overlay) toggle(true);
    else win.show();
  } else if (b === "Dismiss") {
    if (overlay) win.hide();
  } else if (b === "Switch window") await native.call("switch");
  else if (
    c.audio &&
    ["Play / pause", "Next track", "Quieter", "Louder"].includes(b)
  )
    await native.call("media", {
      key: {
        "Play / pause": "toggle",
        "Next track": "next",
        Quieter: "quieter",
        Louder: "louder",
      }[b],
    });
  if (b !== "Off") {
    log("AirTouch · " + b);
    sync();
  }
}
async function handle(type, v) {
  switch (type) {
    case "init":
      return state();
    case "targets": {
      if (c.privacy || active)
        throw Error("Finish the current task and turn off privacy mode.");
      if (!win32) throw Error("Window control requires Windows.");
      const windows = (
        await desktopCapturer.getSources({
          types: ["window"],
          thumbnailSize: { width: 0, height: 0 },
        })
      ).filter((w) => /^window:\d+:\d+$/.test(w.id) && w.name !== "AURIX");
      targets = new Set(windows.map((w) => w.id));
      return windows.map(({ id, name }) => ({ id, name }));
    }
    case "controlTask":
      return submit({ text: v.text }, null, v.target);
    case "submit":
      return submit(v);
    case "run": {
      let r = routines.find((r) => r.id === v);
      if (!r) throw Error("Missing routine.");
      return submit({ text: r.name }, r);
    }
    case "cancel":
      emergency();
      return;
    case "pause":
      paused = !paused;
      break;
    case "clear":
      emergency();
      chat = [];
      turns = [];
      last = "";
      lastSite = "";
      if (overlay) win.setSize(420, 222);
      break;
    case "config": {
      if (accountBusy && !(v.privacy && !c.privacy))
        throw Error("Wait for the connection check.");
      if (v.provider === "Compatible") endpoint(v);
      if (v.allow.some((x) => !c.allow.includes(x)))
        throw Error("Grant permissions using the system prompt.");
      if (c.persist && !v.persist)
        await confirm(
          "Disable memory?",
          "All saved facts, notes, tasks and aliases will be removed.",
        );
      settings(v);
      return;
    }
    case "history":
      history = [];
      db.set("history", []);
      break;
    case "save":
      if (!c.persist) throw Error("Enable persistent memory first.");
      if (v.kind === "alias") resolveSteps([v.value], "");
      facts = [v, ...facts.filter((x) => x.id !== v.id)];
      remember();
      break;
    case "erase":
      await confirm(
        "Clear memory?",
        "Removes all saved facts, notes, tasks and aliases.",
      );
      db.set("task", []);
      db.set("note", []);
      facts = [];
      remember();
      break;
    case "forget":
      facts = facts.filter((x) => x.id !== v);
      remember();
      break;
    case "timer":
      timers = timers.filter((x) => x.id !== v);
      db.set("timers", timers);
      break;
    case "export":
    case "diagnostics": {
      const { filePath } = await dialog.showSaveDialog(win, {
        defaultPath: "aurix-" + type + ".json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (filePath && /\.json$/i.test(filePath))
        await fs.promises.writeFile(
          filePath,
          JSON.stringify(
            type === "export"
              ? { facts, tasks: db.get("task", []), notes: db.get("note", []) }
              : {
                  version: app.getVersion(),
                  os: process.platform,
                  electron: process.versions.electron,
                  arch: process.arch,
                  provider: c.provider,
                  metrics: metrics(),
                  plugins: plugins.length,
                  errors: history.filter((x) => x.result === "Stopped").length,
                },
            null,
            2,
          ),
        );
      break;
    }
    case "routine":
      resolveSteps(v.steps, "");
      if (v.key && routines.some((r) => r.id !== v.id && r.key === v.key))
        throw Error("Shortcut already assigned.");
      if (v.at && v.enabled)
        await confirm(
          "Schedule " + v.name + " daily at " + v.at + "?",
          v.steps.join("\n"),
        );
      routines = [v, ...routines.filter((r) => r.id !== v.id)];
      db.set("routines", routines);
      shortcuts();
      break;
    case "remove":
      routines = routines.filter((r) => r.id !== v);
      db.set("routines", routines);
      shortcuts();
      break;
    case "install": {
      let {
        filePaths: [file],
      } = await dialog.showOpenDialog(win, {
        properties: ["openFile"],
        filters: [{ name: "AURIX plugin", extensions: ["json"] }],
      });
      if (!file) return;
      try {
        if (fs.statSync(file).size > 32768) throw Error("Manifest too large.");
        const p = plugin.parse(JSON.parse(fs.readFileSync(file, "utf8")));
        await confirm(
          "Install " + p.name + "?",
          p.id +
            " · " +
            p.version +
            " · Local only\n" +
            p.commands.map((x) => x.phrase + " → " + x.command).join("\n"),
        );
        plugins = [
          { ...p, enabled: false },
          ...plugins.filter((x) => x.id !== p.id),
        ];
        db.set("plugins", plugins);
        log("Plugin installed");
      } catch (e) {
        log("Plugin install", "Stopped");
        sync();
        throw e;
      }
      break;
    }
    case "plugin":
    case "uninstall":
      plugins =
        type === "plugin"
          ? plugins.map((p) => (p.id === v ? { ...p, enabled: !p.enabled } : p))
          : plugins.filter((p) => p.id !== v);
      db.set("plugins", plugins);
      break;
    case "key":
      if (!["Groq", "Compatible"].includes(c.provider))
        throw Error("Select a key provider.");
      vault.put("key:" + endpoint(c), v || null);
      break;
    case "auth":
    case "models": {
      if (c.privacy || active || accountBusy)
        throw Error("Disable privacy mode or finish the active request first.");
      accountBusy = true;
      active = new AbortController();
      sync();
      try {
        if (type === "auth") db.set("textConsent", null);
        if (type === "auth")
          await authorize(
            vault,
            (url) => shell.openExternal(url),
            active.signal,
          );
        return await models(
          c,
          vault,
          AbortSignal.any([active.signal, AbortSignal.timeout(18000)]),
        );
      } finally {
        accountBusy = false;
        active = null;
        sync();
      }
    }
    case "revokeText":
      db.set("textConsent", null);
      break;
    case "logout":
      db.set("textConsent", null);
      if (active) throw Error("Cancel the active request first.");
      vault.put("profile", null);
      turns = [];
      break;
    case "usage":
      return shell.openExternal("https://chatgpt.com/settings/usage");
    case "window":
      switch (v) {
        case "min":
          return win.minimize();
        case "max":
          return win.isMaximized() ? win.unmaximize() : win.maximize();
        case "close":
          return win.close();
        case "hide":
          emergency();
          return win.hide();
        case "overlay":
          return toggle();
        case "quit":
          return app.quit();
      }
      break;
    case "permit":
      return permit(v);
    case "release":
      grants.delete(v);
      if (v === "camera") release();
      break;
    case "sensor":
      sensor = v;
      break;
    case "listen":
      if (c.privacy || !grants.has("microphone"))
        throw Error("Microphone off.");
      return speech.call("listen", { data: Buffer.from(v).toString("base64") });
    case "voices":
      return speech.call("voices");
    case "speak":
      return speech.call(
        "speak",
        { data: v, level: c.speed, voice: c.voice },
        25000,
      );
    case "arm":
      if (!v) {
        release();
        break;
      }
      if (
        !grants.has("camera") ||
        c.privacy ||
        !win32 ||
        !globalShortcut.isRegistered("Control+Shift+F12")
      )
        throw Error("Needs Windows, active camera and the emergency shortcut.");
      await confirm(
        "Enable desktop gestures?",
        "Pointer and pinch may interact with other apps. Keep sensitive windows closed. Ctrl + Shift + F12 stops all input.\n" +
          ["palm", "fist", "victory"].map((k) => k + " → " + c[k]).join("\n"),
      );
      armed = grants.has("camera") && !c.privacy;
      break;
    case "gesture":
      return gesture(v);
    case "screen": {
      if (c.privacy) throw Error("Privacy mode is on.");
      await confirm(
        "Preview desktop sources?",
        "Window titles and monitor names are listed locally. Pick one to capture a still image.",
      );
      if (c.privacy) return [];
      const list = await desktopCapturer.getSources({
        types: ["screen", "window"],
        thumbnailSize: { width: 0, height: 0 },
      });
      sources = new Set(list.map((s) => s.id));
      return list.map((s) => ({ id: s.id, name: s.name }));
    }
    case "capture": {
      if (!sources.delete(v) || c.privacy)
        throw Error("Select a source again.");
      sources.clear();
      const list = await desktopCapturer.getSources({
        types: [v.startsWith("screen:") ? "screen" : "window"],
        thumbnailSize: { width: 1440, height: 900 },
      });
      const chosen = list.find((s) => s.id === v);
      if (!chosen || chosen.thumbnail.isEmpty() || c.privacy)
        throw Error("Capture unavailable.");
      return (
        "data:image/jpeg;base64," +
        chosen.thumbnail.toJPEG(78).toString("base64")
      );
    }
  }
  sync();
}
async function start() {
  if (win32) app.setAppUserModelId("org.aurix.desktop");
  db = new Store(path.join(app.getPath("userData"), "assistant.sqlite"));
  const parsed = config.safeParse({ ...defaults, ...db.get("settings", {}) });
  c = parsed.success ? parsed.data : { ...defaults };
  facts = c.persist ? memory.array().parse(db.get("facts", [])) : [];
  routines = routine.array().parse(db.get("routines", []));
  plugins = db.get("plugins", []).map(({ enabled, ...p }) => ({
    ...plugin.parse(p),
    enabled: enabled === true,
  }));
  history = c.history ? db.get("history", []) : [];
  timers = db.get("timers", []);
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1180,
    height: 790,
    minWidth: 900,
    minHeight: 620,
    icon,
    title: "AURIX",
    backgroundColor: "#090e15",
    frame: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e) => e.preventDefault());
  wc.on("render-process-gone", () => {
    emergency();
    app.quit();
  });
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler(
    (w, p, o, d) =>
      w === wc &&
      p === "media" &&
      !c.privacy &&
      (d.mediaType === "video"
        ? grants.has("camera")
        : grants.has("microphone")),
  );
  ses.setPermissionRequestHandler((w, p, cb, d) =>
    cb(
      w === wc &&
        p === "media" &&
        !c.privacy &&
        !!d.mediaTypes?.length &&
        d.mediaTypes.every((t) =>
          t === "audio"
            ? grants.has("microphone")
            : t === "video" && grants.has("camera"),
        ),
    ),
  );
  ipcMain.handle("aurix", async (event, type, data) => {
    try {
      if (
        event.sender !== wc ||
        event.senderFrame !== wc.mainFrame ||
        event.senderFrame.url !== pathToFileURL(html).href
      )
        throw Error("Untrusted caller.");
      return { value: await handle(type, message(type, data)) };
    } catch (e) {
      return { error: explain(e) };
    }
  });
  win.on("close", (e) => {
    if (quitting) return;
    if (c.tray) {
      e.preventDefault();
      emergency();
      win.hide();
    }
  });
  app.on("window-all-closed", () => {
    if (!quitting) app.quit();
  });
  tray = new Tray(icon);
  tray.on("double-click", () => show());
  menu();
  shortcuts();
  await win.loadFile(html);
  win.show();
  setInterval(() => {
    if (win.isVisible() && !win.isMinimized()) send("metrics", metrics());
  }, 2500);
  setInterval(tick, 1000);
}
app.on("before-quit", () => {
  if (quitting) return;
  quitting = true;
  active?.abort();
  release();
  globalShortcut.unregisterAll();
  for (let b of [native, speech, pointer]) b.stop();
  tray?.destroy();
});
app.on("will-quit", () => db?.close());
