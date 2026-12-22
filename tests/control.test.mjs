import { test } from "node:test";
import assert from "node:assert/strict";
import { drive, parseInput } from "../app/control.mjs";
import { providerPayload } from "../app/routing.mjs";
import { message } from "../app/schema.mjs";

const point = { x: 111, y: 222 },
  click = { action: "click", ...point },
  type = { action: "type", text: "A full paragraph · café 🐈" };
function fixture(actions) {
  const controller = new AbortController(),
    sent = [];
  const input = {
    task: "Fill the field",
    signal: controller.signal,
    capture: async () => "image",
    predict: async () => JSON.stringify(actions.shift()),
    dispatch: async (op, args) => sent.push([op, args]),
  };
  return { controller, sent, input };
}
test("a paragraph reaches the Windows helper as one input operation", async () => {
  const { sent, input } = fixture([
    { action: "move", ...point },
    click,
    type,
    { action: "scroll", ...point, direction: "down" },
    { action: "done", message: "Draft ready" },
  ]);
  assert.equal(await drive(input), "Draft ready");
  assert.deepEqual(
    sent.map(([op]) => op),
    ["aim", "press", "writeText", "wheel"],
  );
  assert.deepEqual(sent[2][1], { data: type.text });
});
test("no input after stopping while the model is deciding", async () => {
  const { controller, sent, input } = fixture([]);
  input.predict = async () => {
    controller.abort();
    return JSON.stringify(click);
  };
  await assert.rejects(drive(input), { name: "AbortError" });
  assert.equal(sent.length, 0);
});
test("control rejects invalid coordinates, keyboard shortcuts, injected keys and repeated typing", async () => {
  for (const a of [
    { ...click, x: 1001 },
    { ...click, y: -1 },
    { action: "key", key: "Enter" },
    { ...type, text: "send\n" },
    { ...click, op: "launch" },
  ])
    assert.throws(() => parseInput(JSON.stringify(a)));
  for (const actions of [[type], [click, type, click, type]])
    await assert.rejects(drive(fixture(actions).input));
  assert.throws(() =>
    message("controlTask", { text: "test", target: "win", skip: true }),
  );
});
test("repeated identical input on an unchanged screen stops", async () => {
  const { sent, input } = fixture(Array(20).fill({ ...click, action: "move" }));
  assert.match(await drive(input), /unchanged screen/);
  assert.equal(sent.length, 3);
});
test("both providers receive window instructions only in control mode", () => {
  const c = { provider: "ChatGPT" };
  assert.match(
    providerPayload(c, [], "control").instructions,
    /one Windows window/,
  );
  assert.match(
    providerPayload({}, [], "control").messages[0].content,
    /one Windows window/,
  );
  assert.doesNotMatch(
    providerPayload(c, [], "route").instructions,
    /one Windows window/,
  );
});
import { parse } from "../app/engine.mjs";
import { browserURI } from "../app/routing.mjs";
test("explicit AI site navigation uses an HTTPS destination and preserves search terms", () => {
  for (const text of [
    "Go to gamingcat.eu using AI",
    "Navigate to gamingcat.eu with ChatGPT.",
    "Visit https://gamingcat.eu via AI",
  ]) {
    const action = parse(text);
    assert.equal(action.id, "site");
    assert.equal(browserURI(action.args), "https://gamingcat.eu/");
  }
  assert.equal(parse("go to some unknown page"), null);
  assert.equal(
    parse("open Edge and search for art using AI").args.query,
    "art using AI",
  );
});
test("desktop can change displays, launch a requested app and click then type", async () => {
  const { sent, input } = fixture([
    { action: "display", number: 2 },
    { action: "openApp", name: "Notepad" },
    click,
    type,
    { action: "done", message: "Done" },
  ]);
  await drive({
    ...input,
    desktop: true,
    task: "Open Notepad and type a paragraph",
  });
  assert.deepEqual(
    sent.map(([op]) => op),
    ["display", "openApp", "press", "writeText"],
  );
  assert.match(
    providerPayload({ provider: "ChatGPT" }, [], "desktop").instructions,
    /across apps/,
  );
});
test("single-window mode refuses desktop steps, desktop refuses unrequested launches", async () => {
  await assert.rejects(
    drive(fixture([{ action: "display", number: 2 }]).input),
    /Entire desktop/,
  );
  await assert.rejects(
    drive({
      ...fixture([{ action: "openApp", name: "Edge" }]).input,
      desktop: true,
    }),
    /Name the app/,
  );
  assert.throws(() => parseInput('{"action":"openApp","name":"cmd.exe"}'));
});

import { splitCommands, resolveSteps } from "../app/schema.mjs";
test("default browser instructions collapse into one ranked Google search", () => {
  for (const t of [
    "Open my browser, then search on google gamingcat eu. Click on the first link.",
    "Please launch my default browser and search Google for gamingcat eu and open the top result.",
    "Open the web browser. Search for gamingcat eu then click the first link.",
  ])
    assert.deepEqual(resolveSteps(splitCommands(t), ""), [
      {
        id: "webSearch",
        args: { engine: "google", query: "gamingcat eu", rank: 1 },
      },
    ]);
  assert.equal(
    parse("note open my browser then search for cats").args.text,
    "open my browser then search for cats",
  );
});
const stale = () => Object.assign(Error("changed"), { code: "STALE_FRAME" });
test("stale click discarded and replanned on a new capture", async () => {
  const { input, sent } = fixture([
    click,
    { ...click, x: 900 },
    { action: "done", message: "ok" },
  ]);
  let captures = 0,
    refreshes = 0;
  const dispatch = input.dispatch;
  input.capture = async () => ++captures;
  input.dispatch = async (...args) => {
    if (!refreshes) throw stale();
    await dispatch(...args);
  };
  input.refresh = async () => refreshes++;
  assert.equal(await drive(input), "ok");
  assert.equal(captures, 3);
  assert.equal(refreshes, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].x, 900);
});
test("stale planning invalidates typing and never repeats prior clicks", async () => {
  const { input, sent } = fixture([click, type]);
  let count = 0;
  input.capture = async () => {
    if (++count === 2) throw stale();
    return "image";
  };
  input.refresh = async () => {};
  await assert.rejects(drive(input), /fresh click/);
  assert.deepEqual(
    sent.map(([op]) => op),
    ["press"],
  );
});
test("no retries on focus loss and at most two refreshes per message", async () => {
  let count = 0;
  const { input } = fixture([]);
  input.capture = async () => {
    throw stale();
  };
  input.refresh = async () => count++;
  await assert.rejects(drive(input), /kept changing/);
  assert.equal(count, 2);
  input.capture = async () => {
    throw Error("Focus changed");
  };
  await assert.rejects(drive(input), /Focus changed/);
  assert.equal(count, 2);
});
test("long desktop and window tasks finish with bounded context", async () => {
  for (const desktop of [false, true]) {
    const { sent, input } = fixture([]);
    let frame = 0;
    input.capture = async () => String(++frame);
    input.predict = async (content) => {
      const { completed, totalCompleted } = JSON.parse(content);
      assert.equal(completed.length, Math.min(24, totalCompleted));
      return JSON.stringify(
        totalCompleted === 80
          ? { action: "done", message: "Finished" }
          : { action: "scroll", ...point, direction: "down" },
      );
    };
    assert.equal(await drive({ ...input, desktop }), "Finished");
    assert.equal(sent.length, 80);
  }
});
test("cancellation works after step twelve", async () => {
  const { controller, input, sent } = fixture(
    Array.from({ length: 60 }, (_, x) => ({ ...click, x })),
  );
  const send = input.dispatch;
  input.dispatch = async (...args) => {
    await send(...args);
    if (sent.length === 19) controller.abort();
  };
  await assert.rejects(drive(input), { name: "AbortError" });
  assert.equal(sent.length, 19);
});
test("typing guard survives rolling context", async () => {
  const { input, sent } = fixture([
    click,
    type,
    ...Array.from({ length: 30 }, (_, x) => ({ ...click, x })),
    type,
  ]);
  await assert.rejects(drive(input), /repeating text/);
  assert.equal(sent.filter(([op]) => op === "writeText").length, 1);
});
