import { _electron } from "playwright-core";
import fs from "node:fs";
import http from "node:http";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aurix-"));
const start = performance.now();
const launch = () =>
  _electron.launch({
    executablePath: process.env.RUNTIME || undefined,
    args: [
      ".",
      "--user-data-dir=" + dir,
      ...(process.env.CI_CONTAINER
        ? [
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--use-fake-device-for-media-stream",
            "--enable-unsafe-swiftshader",
          ]
        : []),
    ],
    timeout: 15000,
  });
let app = await launch();
try {
  const p = await app.firstWindow({ timeout: 8000 });
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => console.error(e));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const shot = async (name) => {
    await p.waitForTimeout(470);
    await p.screenshot({ path: "docs/" + name + ".png" });
  };
  await click("Start offline");
  console.log(
    "Onboarding clicked",
    Math.round(performance.now() - start),
    "ms",
  );
  await app.evaluate(({ app }) => app.getAppMetrics());
  await p.waitForTimeout(2500);
  console.log(
    "Process metrics",
    await app.evaluate(({ app }) =>
      app
        .getAppMetrics()
        .map((m) => [m.type, m.cpu.percentCPUUsage, m.memory.workingSetSize]),
    ),
  );
  await shot("Assistant");
  await click("Computer control");
  await p.getByText(/One approval, no step limit/).waitFor();
  await shot("Control");
  await click("Exit computer control");
  const cmd = async (text) => {
    await p.getByLabel("Command", { exact: true }).fill(text);
    await click("Send");
  };
  await click("Commands");
  await shot("Commands");
  await p.getByPlaceholder("Search commands and examples").fill("tastiest");
  await click("Search for the tastiest food in the UK");
  assert.equal(
    await p.getByLabel("Command", { exact: true }).inputValue(),
    "Search for the tastiest food in the UK",
  );
  const t0 = performance.now();
  await cmd("calculate 12 * (8 + 4)");
  await p.getByText("144", { exact: true }).waitFor();
  console.log("UI command ms", Math.round(performance.now() - t0));
  await cmd("convert 12 km to mi");
  await p.getByText(/7.45645/).waitFor();
  await shot("Conversation");
  await p.locator("input[type=file]").setInputFiles("assets/icon.png");
  await click("Review & crop");
  const rect = await p.getByAltText("Full capture").boundingBox();
  await p.mouse.move(rect.x + 60, rect.y + 60);
  await p.mouse.down();
  await p.mouse.move(rect.x + 190, rect.y + 190, { steps: 5 });
  await p.mouse.up();
  await click("Crop image");
  await p.waitForTimeout(100);
  assert.equal(
    await p.getByAltText("Image to share").evaluate((i) => i.naturalWidth),
    130,
  );
  await click("Remove image");
  console.log("PASS image upload preview and local 130px crop");
  await click("Floating assistant");
  await shot("Overlay");
  await click("Expand");
  await click("Memory");
  await click("New memory");
  await p.getByPlaceholder("A fact to remember").fill("I prefer metric units.");
  await click("Save");
  await p.getByText("I prefer metric units.").waitFor();
  await click("Routines");
  await click("New routine");
  await p.getByPlaceholder("Routine name").fill("Morning check");
  await p.getByPlaceholder(/Offline command/).fill("time");
  await click("Add step");
  await p
    .getByPlaceholder(/Offline command/)
    .last()
    .fill("system status");
  await click("Save");
  await p.getByText("Morning check", { exact: true }).waitFor();
  await shot("Routines");
  await click("Run");
  await p.getByText(/free on home drive/).waitFor();
  await p.waitForTimeout(600);
  await click("Settings");
  await click("Intelligence");
  await p.getByLabel("Reasoning provider").selectOption("ChatGPT");
  await shot("Intelligence");
  await click("AirTouch");
  await shot("AirTouch");
  if (process.env.VIRTUAL_CAMERA) {
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async () => ({ response: 1 });
    });
    await click("Preview camera");
    await p.waitForTimeout(3300);
    console.log(
      "Camera active",
      await p.getByText("No hand", { exact: true }).count(),
    );
    if ((await p.getByText("No hand", { exact: true }).count()) !== 1)
      throw Error("No model output");
    await click("Stop camera");
    await click("Voice");
    await click("Start wake mode");
    await p.waitForTimeout(600);
    await p.getByText("Stop listening", { exact: true }).waitFor();
    console.log("Virtual microphone active");
    await p.keyboard.press("Escape");
    await click("Settings");
  }
  await click("Intelligence");
  let requests = 0;
  const bodies = [];
  const server = http.createServer((req, res) => {
    if (req.url === "/v1/models") return res.end('{"data":[{"id":"local"}]}');
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => bodies.push(JSON.parse(body)));
    requests++;
    if (requests === 2)
      return res.end(
        "data: " +
          JSON.stringify({
            choices: [
              { delta: { content: 'AURIX_ACTIONS:["calculate 23 * 17"]' } },
            ],
          }) +
          "\n\ndata: [DONE]\n\n",
      );
    res.setHeader("content-type", "text/event-stream");
    res.end(
      'data: {"choices":[{"delta":{"content":"Local test reply"}}]}\n\ndata: [DONE]\n\n',
    );
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    await app.evaluate(({ dialog }) => {
      globalThis.promptCount = 0;
      dialog.showMessageBox = async () => ({
        response: ++globalThis.promptCount === 1 ? 2 : 0,
      });
    });
    await p.getByLabel("Reasoning provider").selectOption("Compatible");
    await p
      .getByLabel("API base URL")
      .fill("http://127.0.0.1:" + server.address().port + "/v1");
    await p.getByLabel("API base URL").press("Enter");
    await click("Load models");
    await p.getByText("Selected model").waitFor();
    await click("Assistant");
    await cmd("Write a haiku about clouds");
    await p.getByText("Local test reply", { exact: true }).waitFor();
    await cmd("Open calculator and multiply 23 by 17");
    await p.getByText("391", { exact: true }).waitFor();
    assert.equal(await app.evaluate(() => globalThis.promptCount), 1);
    assert.equal(bodies.length, 2);
    for (const body of bodies) {
      assert.equal(body.messages[0].role, "system");
      assert.match(body.messages[0].content, /AURIX_ACTIONS/);
    }
    assert.equal(
      bodies[1].messages.at(-1).content,
      "Open calculator and multiply 23 by 17",
    );
    console.log("PASS system instruction and tagged plan");
    console.log(
      "PASS provider remembers text grant, fallback runs math with no second prompt",
    );
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async () => ({ response: 0 });
    });
    await app.evaluate(({ shell }) => {
      globalThis.opened = [];
      shell.openExternal = async (url) => globalThis.opened.push(url);
    });
    await cmd("Okay, so I want you to open up edge and go to gamingcat.eu.");
    if (process.platform === "win32") {
      await p
        .getByText("Sent https://gamingcat.eu/ to Microsoft Edge.", {
          exact: true,
        })
        .waitFor();
      assert.deepEqual(await app.evaluate(() => globalThis.opened.splice(0)), [
        "microsoft-edge:https://gamingcat.eu/",
      ]);
    } else {
      await p
        .getByText("Microsoft Edge routing requires Windows.", { exact: true })
        .waitFor();
    }
    assert.equal(requests, 2);
    console.log(
      "PASS exact screenshot input reached Edge routing without an AI call",
    );
    await cmd(
      "Okay, so I want you to open up gamingcat.eu. Then search for the tastiest food in the UK.",
    );
    await p.getByText(/Opened google results/).waitFor();
    const opened = await app.evaluate(() => globalThis.opened);
    assert.equal(opened[0], "https://gamingcat.eu/");
    assert.equal(
      new URL(opened[1]).searchParams.get("q"),
      "the tastiest food in the UK",
    );
    await p.waitForTimeout(600);
    await app.evaluate(({ session }) => {
      globalThis.queries = [];
      session.fromPartition("aurix-results").protocol.handle("https", (req) => {
        globalThis.queries.push(new URL(req.url).searchParams.get("q"));
        return new Response(
          '<div id="search"><div id="tads"><a href="https://ad.example"><h3>Ad</h3></a></div><a href="https://gamingcat.eu/"><h3>GamingCat</h3></a><a href="https://example.org/"><h3>Second</h3></a></div>',
          { headers: { "Content-Type": "text/html" } },
        );
      });
    });
    await cmd(
      "Open my browser, then search on google gamingcat eu. Click on the first link.",
    );
    await p.getByText(/Opened result #1/).waitFor({ timeout: 11000 });
    await shot("ranked");
    await cmd("search for gamingcat eu then open the second link");
    await p.getByText(/Opened result #2/).waitFor();
    await cmd("search for gamingcat eu and click the third result");
    await p.getByText(/verify result #3/).waitFor({ timeout: 11000 });
    assert.deepEqual(
      await app.evaluate(() => globalThis.queries.slice(0, 3)),
      Array(3).fill("gamingcat eu"),
    );
    assert.deepEqual(await app.evaluate(() => globalThis.opened.slice(-3)), [
      "https://gamingcat.eu/",
      "https://example.org/",
      "https://www.google.com/search?q=gamingcat%20eu",
    ]);
    console.log("PASS ranked search, ad exclusion and missing link");
    await cmd("Add task update docs");
    await p.getByText("1. update docs", { exact: true }).waitFor();
    await cmd("complete task 1");
    await p.getByText("1. ✓ update docs", { exact: true }).waitFor();
    await cmd("Close Paint");
    await p.getByText("Permission denied.", { exact: true }).waitFor();
    assert.equal(requests, 2);
    await cmd("timer 4 minutes");
    await click("Activity");
    await click("Cancel");
    await p.getByText("No active timers.").waitFor();
    await click("Settings");
  } finally {
    server.close();
    server.closeAllConnections();
  }
  await click("Privacy");
  await p.getByLabel("Privacy mode").click();
  await click("Assistant");
  assert(await p.getByLabel(/Listen once/).isDisabled());
  await click("Close");
  await p.waitForTimeout(300);
  assert.equal(
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isVisible(),
    ),
    false,
  );
  await app.close();
  app = await launch();
  const reopened = await app.firstWindow();
  await reopened
    .getByRole("button", { name: "Memory", exact: true })
    .click({ timeout: 5000 });
  await reopened.getByText("I prefer metric units.").waitFor({ timeout: 5000 });
  await reopened
    .getByText("Privacy on", { exact: true })
    .waitFor({ timeout: 5000 });
  console.log(
    "PASS command, navigation, memory, routine, privacy, overlay, deny, timers, close-to-tray, relaunch",
  );
} finally {
  await app.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
