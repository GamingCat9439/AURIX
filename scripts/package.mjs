import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { downloadArtifact } from "@electron/get";
import { flipFuses, FuseVersion, FuseV1Options } from "@electron/fuses";
import unzipper from "unzipper";
import * as pe from "resedit";

const read = (file) => fs.readFileSync(file, "utf8");
const pkg = JSON.parse(read("package.json")),
  version = pkg.devDependencies.electron;
const zip =
  process.env.ELECTRON_ZIP ||
  (await downloadArtifact({
    version,
    platform: "win32",
    arch: "x64",
    artifactName: "electron",
  }));
const hash = createHash("sha256").update(fs.readFileSync(zip)).digest("hex");
if (
  hash !==
  JSON.parse(read("node_modules/electron/checksums.json"))[
    "electron-v" + version + "-win32-x64.zip"
  ]
)
  throw Error("Electron checksum mismatch");
if (!fs.existsSync("dist/Bridge.exe"))
  throw Error("Compile the Windows helper with CSC first.");
const root = "release/windows",
  dest = root + "/resources/app";
fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(root, { recursive: true });
const archive = await unzipper.Open.file(zip);
await archive.extract({ path: path.resolve(root) });
fs.rmSync(root + "/resources/default_app.asar", { force: true });
fs.cpSync("dist", dest + "/dist", { recursive: true });
fs.writeFileSync(
  dest + "/package.json",
  JSON.stringify({
    name: "aurix",
    productName: "AURIX",
    version: pkg.version,
    main: "dist/main.cjs",
  }),
);
fs.copyFileSync("LICENSE", root + "/AURIX-LICENSE.txt");
fs.copyFileSync("examples/desk.json", root + "/desk.json");
const deps = [
  "react",
  "react-dom",
  "scheduler",
  "jose",
  "lucide-react",
  "zod",
  "@fontsource-variable/manrope",
  "@fontsource/ibm-plex-mono",
];
let notices = deps
  .map(
    (n) =>
      n +
      "\n" +
      read("node_modules/" + n + "/LICENSE" + (n === "jose" ? ".md" : "")),
  )
  .join("\n\n");
notices +=
  "\nMediaPipe Tasks Vision and hand_landmarker.task (Google)\nhttps://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker\n" +
  read("assets/Apache-2.0.txt");
fs.writeFileSync(root + "/THIRD-PARTY.txt", notices);
const exe = pe.NtExecutable.from(fs.readFileSync(root + "/electron.exe"), {
  ignoreCert: true,
});
const res = pe.NtExecutableResource.from(exe);
const group = pe.Resource.IconGroupEntry.fromEntries(res.entries)[0];
const ico = pe.Data.IconFile.from(fs.readFileSync("assets/icon.ico"));
pe.Resource.IconGroupEntry.replaceIconsForResource(
  res.entries,
  group.id,
  group.lang,
  ico.icons.map((i) => i.data),
);
const v = pe.Resource.VersionInfo.fromEntries(res.entries)[0];
v.setFileVersion(0, 1, 9, 0, 1033);
v.setProductVersion(0, 1, 9, 0, 1033);
v.setStringValues(
  { lang: 1033, codepage: 1200 },
  {
    FileDescription: "AURIX desktop assistant",
    ProductName: "AURIX",
    OriginalFilename: "AURIX.exe",
    InternalName: "AURIX",
    CompanyName: pkg.author,
    LegalCopyright: "Copyright 2026 AURIX contributors",
  },
);
v.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(root + "/AURIX.exe", Buffer.from(exe.generate()));
fs.unlinkSync(root + "/electron.exe");
await flipFuses(root + "/AURIX.exe", {
  version: FuseVersion.V1,
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
});
const files = fs.readdirSync(root, { recursive: true });
const dirs = files
  .filter((f) => fs.statSync(path.join(root, f)).isDirectory())
  .sort((a, b) => b.length - a.length);
fs.writeFileSync(
  "release/unfiles.nsh",
  [
    ...files
      .filter((f) => !dirs.includes(f))
      .map((f) => 'Delete "$INSTDIR\\' + f.replaceAll("/", "\\") + '"'),
    ...dirs.map((f) => 'RMDir "$INSTDIR\\' + f.replaceAll("/", "\\") + '"'),
  ].join("\n"),
);
const makensis =
  process.env.MAKENSIS ||
  [
    "C:/Program Files (x86)/NSIS/makensis.exe",
    "C:/Program Files/NSIS/makensis.exe",
  ].find((p) => fs.existsSync(p)) ||
  "makensis";
const define = process.platform === "win32" ? "/D" : "-D";
execFileSync(
  makensis,
  [
    `${define}AURIX_SETUP=${path.resolve("release", `AURIX-Setup-${pkg.version}-x64.exe`)}`,
    `${define}AURIX_ICON=${path.resolve("assets", "icon.ico")}`,
    `${define}AURIX_PAYLOAD=${path.resolve(root, "*")}`,
    `${define}AURIX_UNFILES=${path.resolve("release", "unfiles.nsh")}`,
    path.resolve("scripts", "installer.nsi"),
  ],
  { stdio: "inherit" },
);
