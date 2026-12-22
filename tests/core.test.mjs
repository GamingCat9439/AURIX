import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { once } from "node:events";
import {
  calculate,
  parse,
  permission,
  validate,
  search,
  Store,
} from "../app/engine.mjs";
import {
  message,
  defaults,
  plugin,
  config,
  resolveSteps,
  routine,
} from "../app/schema.mjs";
import {
  ask,
  models,
  catalog,
  endpoint,
  shared,
  stream,
  authorize,
} from "../app/provider.mjs";
import { Gesture } from "../ui/gesture.mjs";

test("voice variants normalize", () => {
  for (let x of [
    "Make it quieter.",
    "Please lower my volume",
    "Turn the volume down",
  ])
    assert.deepEqual(parse(x), parse("volume down"));
  assert.equal(parse("set volume to 40%").args.level, 40);
  assert.equal(parse("Open Spotify.").args.target, "Spotify");
  assert.equal(parse("explain these settings"), null);
});
test("follow up context and ambiguity", () => {
  assert.throws(() => parse("center it"));
  assert.deepEqual(parse("Move it to my second monitor.", "Spotify").args, {
    target: "Spotify",
    op: "monitor",
    monitor: 2,
  });
  assert.equal(parse("snap it left", "Paint").args.op, "left");
});
test("timer and reminder durations", () => {
  assert.equal(parse("set a timer for 3 minutes").args.seconds, 180);
  assert.equal(parse("remind me to stretch in 2 hours").args.label, "stretch");
  assert.throws(() => parse("timer 0 seconds"));
});
test("arithmetic grammar has no code path", () => {
  assert.equal(calculate("3*(-8+10)/2"), "3");
  assert.equal(calculate("32 f to c"), "0 °C");
  assert.equal(calculate("1 kg to g"), "1000 g");
  assert.equal(calculate("2.5 km to m"), "2500 m");
  for (let x of [
    'require("fs")',
    "1/0",
    "4; alert()",
    "2 km to lb",
    "(1+2",
    "3constructor",
  ])
    assert.throws(() => calculate(x));
});
test("action registry blocks bad inputs", () => {
  for (let id of ["eval", "__proto__", "toString", "shell"])
    assert.throws(() => validate({ id, args: {} }));
  assert.throws(() => validate({ id: "time", args: { command: "calc.exe" } }));
  assert.throws(() => parse("set volume to 105%"));
  for (let url of [
    "javascript:void(1)",
    "file:///something",
    "https://user:pass@example.com",
  ])
    assert.throws(() => validate({ id: "site", args: { url } }));
});
test("sensitive actions require every-use approval", () => {
  assert.equal(permission(parse("time"), []), "run");
  assert.equal(permission(parse("play"), []), "ask");
  assert.equal(permission(parse("play"), ["media"]), "run");
  assert.equal(permission(parse("close Paint"), ["windows"]), "once");
  assert.equal(permission(parse("open example.com"), ["web"]), "once");
});
test("restricted IPC boundary and settings", () => {
  assert.throws(() => message("send", {}));
  assert.throws(() => message("constructor", null));
  assert.throws(() =>
    message("submit", { text: "x", image: "https://remote" }),
  );
  assert.throws(() => message("gesture", { op: "shell", x: 0, y: 0 }));
  assert.throws(() => message("config", { ...defaults, timeout: -1 }));
  assert.deepEqual(config.parse(defaults), defaults);
});
test("SQLite settings + memory survive reopening and clear", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aurix-store-")),
    file = path.join(dir, "test.db");
  let db = new Store(file);
  db.set("settings", defaults);
  db.set("facts", [{ name: "don't forget" }]);
  db.close();
  db = new Store(file);
  assert.deepEqual(db.get("settings"), defaults);
  assert.equal(db.get("facts")[0].name, "don't forget");
  db.set("facts", []);
  assert.deepEqual(db.get("facts"), []);
  db.close();
  fs.rmSync(dir, { recursive: true });
});
test("search stays in approved tree", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aurix-find-"));
  fs.mkdirSync(path.join(dir, "docs"));
  fs.writeFileSync(path.join(dir, "docs", "note.txt"), "");
  fs.writeFileSync(path.join(dir, "outside.txt"), "");
  if (process.platform !== "win32")
    fs.symlinkSync(dir, path.join(dir, "docs", "link"));
  assert.equal(
    await search(path.join(dir, "docs"), ".txt", new AbortController().signal),
    "note.txt",
  );
  fs.rmSync(dir, { recursive: true });
});
test("routine validates every offline step before dispatch", () => {
  const list = resolveSteps(["open Paint", "snap it right", "time"], "");
  assert.equal(list[1].args.target, "Paint");
  assert.throws(() => resolveSteps(["time", "a model request"], ""));
  assert.equal(
    routine.safeParse({
      name: "x",
      steps: [],
      id: 2,
      enabled: true,
      key: "",
      at: "25:00",
    }).success,
    false,
  );
});
test("plugins accept local declarations only", () => {
  const ok = JSON.parse(fs.readFileSync("examples/desk.json"));
  assert.deepEqual(plugin.parse(ok), ok);
  for (let extra of [
    { api: 2 },
    { script: "abc" },
    { permissions: ["network"] },
    { commands: [{ phrase: "test", command: "open Discord" }] },
  ])
    assert.throws(() => plugin.parse({ ...ok, ...extra }));
});
test("pinch debounces, drag releases immediately on loss", () => {
  let events = [],
    g = new Gesture((op) => events.push(op)),
    c = { ...defaults, pointer: true, pinch: true };
  for (let t of [0, 120, 350]) g.frame("pinch", 0.4, 0.4, t, c);
  assert(!events.includes("down"));
  g.frame("pinch", 0.4, 0.4, 500, c);
  g.frame("pinch", 0.5, 0.4, 700, c);
  g.frame(null, 0, 0, 750, c);
  g.reset();
  assert.deepEqual(
    events.filter((x) => x !== "move"),
    ["down", "up"],
  );
});
test("different poses reset dwell", () => {
  const events = [],
    g = new Gesture((v) => events.push(v));
  for (let [pose, t] of [
    ["palm", 0],
    ["fist", 410],
    ["fist", 850],
    ["fist", 900],
    ["fist", 2000],
  ])
    g.frame(pose, 0.4, 0.4, t, defaults);
  assert.deepEqual(events, ["fist"]);
});
test("provider boundaries + scope checks", () => {
  for (let base of [
    "http://example.org",
    "file:///abc",
    "https://key@host",
    "https://host?key=value",
  ])
    assert.throws(() => endpoint({ provider: "Compatible", base }));
  assert(!shared("openid email profile"));
  assert(!shared("chatgpt.tokens.use.directX"));
  assert(shared("openid chatgpt.tokens.use.direct"));
  assert.deepEqual(
    catalog({
      models: [
        {
          slug: "x",
          display_name: "X",
          visibility: "list",
          input_modalities: ["text"],
        },
        { slug: "y", visibility: "hide" },
      ],
    }),
    [{ id: "x", name: "X", vision: false }],
  );
});
test("SSE handles Unicode chunk splits and incomplete responses", async () => {
  const bytes = Buffer.from(
    'data: {"type":"response.output_text.delta","delta":"Hi 🌍"}\n\ndata: {"type":"response.completed"}\n\n',
  );
  assert.equal(
    await stream(
      Array.from(bytes, (x) => Buffer.from([x])),
      true,
      () => {},
    ),
    "Hi 🌍",
  );
  await assert.rejects(stream([bytes.subarray(0, 68)], true, () => {}));
  await assert.rejects(
    stream([Buffer.from('data: {"type":"response.failed"}\n')], true, () => {}),
  );
});
test("loopback OAuth rejects invalid state and supports cancellation", async () => {
  const store = new Map(),
    vault = { get: (k) => store.get(k), put: (k, v) => store.set(k, v) },
    controller = new AbortController();
  let checked = false;
  await assert.rejects(
    authorize(
      vault,
      async (url) => {
        const u = new URL(url),
          q = u.searchParams;
        assert.equal(u.origin, "https://auth.openai.com");
        assert.equal(q.get("client_id"), "dynamic_agent_client");
        assert.equal(q.get("code_challenge_method"), "S256");
        const r = await fetch(q.get("redirect_uri") + "?state=bad&code=x");
        assert.equal(r.status, 400);
        checked = true;
        controller.abort();
      },
      controller.signal,
    ),
  );
  assert(checked);
  assert(!store.has("profile"));
});
test("local HTTP provider discovery, text stream, cancellation", async () => {
  const server = http.createServer((req, res) => {
    if (req.url === "/v1/models") return res.end('{"data":[{"id":"local"}]}');
    if (req.url === "/v1/chat/completions") {
      res.setHeader("content-type", "text/event-stream");
      return res.end(
        'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\ndata: [DONE]\n\n',
      );
    }
    res.writeHead(404).end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const c = {
        ...defaults,
        provider: "Compatible",
        model: "local",
        base: "http://127.0.0.1:" + server.address().port + "/v1",
      },
      signal = AbortSignal.timeout(2000),
      vault = { get: () => "" };
    assert.equal((await models(c, vault, signal))[0].id, "local");
    assert.equal(
      await ask(
        c,
        vault,
        [{ role: "user", content: "hi" }],
        null,
        signal,
        () => {},
      ),
      "Hello",
    );
    await assert.rejects(models(c, vault, AbortSignal.abort()));
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
test("model plans reject unsafe actions and untyped arguments", async () => {
  const { proposal } = await import("../app/engine.mjs");
  assert.equal(proposal('[{"id":"time","args":{}}]')[0].id, "time");
  assert.throws(() => proposal('[{"id":"launch","args":{"target":"Paint"}}]'));
  assert.throws(() =>
    proposal('[{"id":"timer","args":{"seconds":-1,"label":"X"}}]'),
  );
  assert.throws(() => proposal('[{"id":"time","args":{"extra":1}}]'));
});
import { instantModel, canRetry } from "../app/routing.mjs";
import { planCommands } from "../app/schema.mjs";
test("explicit Edge website is one confirmed action", () => {
  for (const t of [
    "Open edge and go to gamingcat.eu",
    "open gamingcat.eu in Microsoft Edge",
    "Open Edge and then visit https://gamingcat.eu",
  ]) {
    let a = parse(t);
    assert.deepEqual(a, {
      id: "site",
      args: { browser: "Edge", url: "https://gamingcat.eu/" },
    });
    assert.equal(permission(a, ["applications"]), "once");
  }
  assert.equal(parse("open Edge").id, "launch");
  assert.equal(parse("open Edge and go to javascript:alert(1)"), null);
});
test("Instant requires a listed model, respects catalog visibility", () => {
  const list = catalog({
    models: [
      { slug: "sol", display_name: "Sol" },
      { slug: "hidden-instant", visibility: "hide" },
    ],
  });
  assert.equal(instantModel(list), undefined);
  assert.equal(
    instantModel([...list, { id: "chat-latest" }]).id,
    "chat-latest",
  );
  assert.equal(
    instantModel([...list, { id: "catalog-id", name: "GPT Instant" }]).id,
    "catalog-id",
  );
});
test("fallback validates the whole suggestion and denies unsafe steps", () => {
  assert.equal(parse("open calculator and multiply 23 by 17"), null);
  assert.equal(
    planCommands('["open Edge and go to gamingcat.eu"]', "")[0].id,
    "site",
  );
  assert.throws(() => planCommands('["time","close Paint"]', ""));
  assert.throws(() => planCommands('["run a shell command"]', ""));
  assert.equal(canRetry(Error("Permission denied.")), false);
  assert.equal(canRetry({ code: "APP_NOT_FOUND" }), true);
});
import { examples, engines } from "../app/catalog.mjs";
import { searchURL, utility } from "../app/extra.mjs";
import { splitCommands } from "../app/schema.mjs";
test("every command example resolves without AI", () => {
  for (const t of Object.values(examples).flat())
    assert.ok(resolveSteps(splitCommands(t), "").length, t);
});
test("Edge followed by a search preserves browser, query and order", () => {
  const steps = resolveSteps(
    splitCommands(
      "Open edge and go to gamingcat.eu. Then search for the tastiest food in the uk.",
    ),
    "",
  );
  assert.deepEqual(
    steps.map((a) => a.id),
    ["site", "webSearch"],
  );
  assert.equal(steps[0].args.url, "https://gamingcat.eu/");
  assert.equal(steps[1].args.browser, "Edge");
  assert.equal(steps[1].args.query, "the tastiest food in the uk");
  assert.equal(parse("search for files named notes").id, "search");
  assert.equal(
    splitCommands("search for next generation processors").length,
    1,
  );
  assert.equal(splitCommands("note read and then open Spotify").length, 1);
});
test("search paths are fixed and queries stay encoded", () => {
  for (const engine of Object.keys(engines)) {
    const url = new URL(searchURL(engine, "topic &a=1#test"));
    assert.equal(url.protocol, "https:");
    assert.equal(url.hash, "");
    assert.equal(url.searchParams.has("a"), false);
  }
  assert.throws(() => searchURL("__proto__", "abc"));
});
test("quick commands retain confirmation for closing apps", () => {
  for (const t of [
    "open Edge",
    "search for cats",
    "play",
    "open documents",
    "snap Paint right",
  ])
    assert.equal(permission(parse(t), [], true), "run");
  assert.equal(permission(parse("close Paint"), [], true), "once");
  assert.equal(permission(parse("search for cats"), [], false), "once");
});
test("expanded utilities", () => {
  const run = (t) => {
    const a = parse(t);
    return a.id === "calc" ? calculate(a.args.expr) : utility(a.id, a.args);
  };
  assert.equal(run("average 5, 10, 15"), "10");
  assert.equal(run("20% off 85"), "68");
  assert.equal(run("convert 1.5 l to ml"), "1500 ml");
  assert.equal(run("uppercase hello world"), "HELLO WORLD");
  assert.equal(run("count words in one two three"), "3 words");
  assert.equal(run("slugify Hello World"), "hello-world");
  assert.equal(parse("open wifi settings").args.page, "network-wifi");
});
import {
  normalizeRequest,
  browserURI,
  desktopRequest,
  providerPayload,
} from "../app/routing.mjs";
test("conversational Edge request routes directly, including exact reported input", () => {
  for (const phrase of [
    "Okay, so I want you to open up edge and go to gamingcat.eu.",
    "Hey Aurix, could you please launch Microsoft Edge and visit gamingcat.eu?",
    "I would like you to pull up Edge and go to gamingcat.eu please",
    "Okay, can you open gamingcat.eu in Edge?",
  ]) {
    const steps = resolveSteps(splitCommands(phrase), "");
    assert.equal(steps.length, 1);
    assert.equal(steps[0].id, "site");
    assert.equal(
      browserURI(steps[0].args),
      "microsoft-edge:https://gamingcat.eu/",
    );
    assert.equal(permission(steps[0], [], true), "run");
  }
  assert.throws(() => browserURI({ url: "file:///local", browser: "Edge" }));
});
test("questions and negations stay out of local execution", () => {
  for (const t of [
    "Please do not open Edge",
    "Could you explain how to open Edge?",
    "I want you to never open Edge",
    'What does "open Edge" do?',
  ]) {
    assert.equal(parse(t), null);
    assert(!desktopRequest(t));
  }
  assert.equal(
    normalizeRequest("Okay, so I want you to open up Edge"),
    "open Edge",
  );
});
test("system instructions are separate on both transports", () => {
  const turns = [{ role: "user", content: "Can you bring up the site?" }];
  for (const mode of ["chat", "route", "suggest"]) {
    const responses = providerPayload(
      { provider: "ChatGPT", model: "test" },
      turns,
      mode,
    );
    const compat = providerPayload(
      { provider: "Compatible", model: "test" },
      turns,
      mode,
    );
    assert.match(responses.instructions, /AURIX/);
    assert.equal(compat.messages[0].role, "system");
    assert.equal(compat.messages[0].content, responses.instructions);
    assert.equal(
      responses.instructions.includes("AURIX_ACTIONS:"),
      mode === "route",
    );
    assert.deepEqual(responses.input, turns);
    assert.deepEqual(compat.messages.slice(1), turns);
  }
});

import { destination } from "../app/results.mjs";
test("search and select is a single ranked request", () => {
  for (const [text, rank] of [
    ["search for gamingcat eu and click on the first result.", 1],
    ["search for gamingcat eu and open the second link", 2],
    ["search for gamingcat eu. Then visit result #3", 3],
    ["search for gamingcat eu, then click the top hit", 1],
    ["search for gamingcat eu and go to the 4th result", 4],
  ]) {
    const steps = resolveSteps(splitCommands(text), "");
    assert.equal(steps.length, 1);
    assert.deepEqual(steps[0].args, {
      engine: "google",
      query: "gamingcat eu",
      rank,
    });
  }
  assert.equal(
    parse('search for "rock and click the first result"').args.rank,
    undefined,
  );
  assert.equal(parse("search for cats and dogs").args.query, "cats and dogs");
  const steps = resolveSteps(
    splitCommands(
      "open Edge and search bing for cats and then open the third result then start stopwatch",
    ),
    "",
  );
  assert.deepEqual(steps[0].args, {
    engine: "bing",
    browser: "Edge",
    query: "cats",
    rank: 3,
  });
  assert.equal(steps[1].id, "stopwatch");
});
test("check the selected destination after decoding search redirects", () => {
  const target = "https://gamingcat.eu/";
  assert.equal(
    destination(
      "https://www.google.com/url?q=" + encodeURIComponent(target),
      "google",
    ),
    target,
  );
  assert.equal(
    destination(
      "https://www.bing.com/ck/a?u=a1" +
        Buffer.from(target).toString("base64url"),
      "bing",
    ),
    target,
  );
  assert.equal(
    destination(
      "https://duckduckgo.com/l/?uddg=" + encodeURIComponent(target),
      "duckduckgo",
    ),
    target,
  );
  for (const u of [
    "javascript:alert(1)",
    "https://127.0.0.1/",
    "https://user@example.com",
    "https://example.com/a.exe",
    "https://example.com:8080",
    "http://example.org",
    "https://www.google.com/url?q=file:///test",
  ])
    assert.equal(destination(u, "google"), null);
});
