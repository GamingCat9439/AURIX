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
  await p.waitForTimeout(600);
  const names = () =>
    p.evaluate(() =>
      document
        .getAnimations()
        .map((a) => a.animationName || a.transitionProperty),
    );
  assert.ok((await names()).includes("ring"));
  const line = () =>
    p.evaluate(
      () =>
        getComputedStyle(document.querySelector("nav"), "::after").transform,
    );
  const before = await line();
  await click("Routines");
  await p.waitForTimeout(400);
  assert.notEqual(await line(), before);
  await click("Assistant");
  await p.waitForTimeout(500);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForTimeout(180);
  assert.deepEqual(await names(), []);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await click("Settings");
  await click("Appearance");
  await p.getByRole("switch", { name: "Reduce motion" }).click();
  await click("Assistant");
  await p.waitForTimeout(400);
  assert.deepEqual(await names(), []);
  console.log("PASS orbit, navigation, system and app reduced motion");
} finally {
  await app.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
