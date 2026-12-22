import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { createHash } from "node:crypto";
fs.mkdirSync("dist", { recursive: true });
const copy = (from, to = path.basename(from)) =>
  fs.cpSync(from, "dist/" + to, { recursive: true });
if (
  createHash("sha256")
    .update(fs.readFileSync("assets/hand.task"))
    .digest("hex") !==
  "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"
)
  throw Error("Hand tracking model checksum mismatch.");
for (const f of [
  "ui/index.html",
  "app/preload.cjs",
  "assets/icon.png",
  "assets/hand.task",
  "ui/pcm.js",
  "node_modules/@mediapipe/tasks-vision/wasm",
])
  copy(f);
copy("node_modules/@mediapipe/tasks-vision/vision_bundle.mjs", "vision.mjs");
await build({
  entryPoints: ["app/main.mjs"],
  bundle: true,
  external: ["electron"],
  platform: "node",
  target: "node24",
  outfile: "dist/main.cjs",
  format: "cjs",
});
await build({
  entryPoints: ["ui/main.jsx"],
  bundle: true,
  external: ["./vision.mjs"],
  platform: "browser",
  format: "esm",
  target: "chrome140",
  minify: true,
  loader: { ".woff2": "file", ".woff": "file" },
  outfile: "dist/ui.js",
});
const csc =
  process.env.CSC ||
  (process.platform === "win32"
    ? path.join(
        process.env.SystemRoot,
        "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
      )
    : null);
if (csc) {
  const speech =
    process.platform === "win32"
      ? execFileSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Add-Type -AssemblyName System.Speech; [System.Speech.Synthesis.SpeechSynthesizer].Assembly.Location",
          ],
          { encoding: "utf8" },
        ).trim()
      : "System.Speech.dll";
  execFileSync(
    csc,
    [
      "-target:exe",
      "-out:" + path.resolve("dist", "Bridge.exe"),
      "-r:System.Drawing.dll",
      "-r:System.Windows.Forms.dll",
      "-r:System.Web.Extensions.dll",
      "-r:" + speech,
      path.resolve("native", "Bridge.cs"),
      path.resolve("native", "Control.cs")
    ],
    { stdio: "inherit" },
  );
}
