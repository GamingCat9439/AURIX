@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
where node.exe >nul 2>nul || (
 echo Install Node.js 24 and Git for Windows first.
 pause
 exit /b 1
)
set "AURIX_PUSH=%~f0"
node -e "const src=require('fs').readFileSync(process.env.AURIX_PUSH,'utf8');eval(src.slice(src.lastIndexOf('// NODE'+'-START')))" -- push %1
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Publish did not finish.
pause
exit /b %RESULT%
// NODE-START
const SOURCE_PATHS=[
  ".github/ISSUE_TEMPLATE/bug.md",
  ".github/ISSUE_TEMPLATE/feature.md",
  ".github/pull_request_template.md",
  ".github/workflows/windows.yml",
  ".gitignore",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "LICENSE",
  "Push-AURIX.bat",
  "README.md",
  "REPORT.md",
  "SECURITY.md",
  "app/catalog.mjs",
  "app/control.mjs",
  "app/engine.mjs",
  "app/extra.mjs",
  "app/lookup.mjs",
  "app/main.mjs",
  "app/native.mjs",
  "app/preload.cjs",
  "app/provider.mjs",
  "app/results.mjs",
  "app/routing.mjs",
  "app/schema.mjs",
  "assets/Apache-2.0.txt",
  "assets/hand.task",
  "assets/icon.ico",
  "assets/icon.png",
  "assets/icon.svg",
  "build.bat",
  "dev.bat",
  "docs/AirTouch.png",
  "docs/Assistant.png",
  "docs/Commands.png",
  "docs/Control.png",
  "docs/ControlDemo.png",
  "docs/Conversation.png",
  "docs/DesktopDemo.png",
  "docs/EXTENSIONS.md",
  "docs/Intelligence.png",
  "docs/Overlay.png",
  "docs/Routines.png",
  "docs/TimerDemo.png",
  "docs/ranked.png",
  "examples/desk.json",
  "native/Bridge.cs",
  "native/Control.cs",
  "package-lock.json",
  "package.json",
  "scripts/compile.mjs",
  "scripts/installer.nsi",
  "scripts/package.mjs",
  "setup.bat",
  "test.bat",
  "tests/control.test.mjs",
  "tests/core.test.mjs",
  "tests/motion.mjs",
  "tests/smoke.mjs",
  "ui/Core.jsx",
  "ui/gesture.mjs",
  "ui/index.html",
  "ui/main.jsx",
  "ui/media.mjs",
  "ui/pcm.js",
  "ui/style.css"
];
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createInterface } = require("node:readline/promises");
const root = process.cwd();
const home = path.join(
  process.env.LOCALAPPDATA || require("node:os").homedir(),
  "AURIX-Publish",
);
const prefs = path.join(home, "github.json");
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const fail = (msg) => {
  throw Error(msg);
};
const env = { ...process.env };
for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[k];
function git(args, { optional = false, live = false } = {}) {
  const run = spawnSync("git", args, {
    env,
    encoding: "utf8",
    stdio: live ? "inherit" : ["inherit", "pipe", "pipe"],
  });
  if (run.error) fail("Install Git for Windows with Git Credential Manager.");
  if (run.status === 0) return (run.stdout || "").trim();
  if (optional) return null;
  fail(
    run.stderr?.trim() ||
      "Git stopped. Review the error above. No force push was attempted.",
  );
}
const get = (...args) => git(args, { optional: true });
const run = (...args) => git(args, { live: true });
function github(url) {
  const match =
    /^(?:(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/))?([a-z0-9-]+)\/([a-z0-9_.-]+?)(?:\.git)?\/?$/i.exec(
      url || "",
    );
  if (!match || /^\.+$/.test(match[2]))
    fail(
      "Use a GitHub owner/repository or GitHub URL without passwords or tokens.",
    );
  return match[1] + "/" + match[2];
}
async function main() {
  const pkg = read("package.json");
  if (
    pkg.name !== "aurix" ||
    !fs.existsSync("app/main.mjs") ||
    !fs.existsSync("native/Bridge.cs")
  )
    fail("Put this BAT beside package.json in the extracted AURIX source.");
  if (
    !get("config", "--get", "credential.helper") &&
    get("credential-manager", "--version")
  ) {
    env.GIT_CONFIG_COUNT = "1";
    env.GIT_CONFIG_KEY_0 = "credential.helper";
    env.GIT_CONFIG_VALUE_0 = "manager";
  }
  const local = fs.existsSync(".git");
  const origin = local
    ? get("remote", "get-url", "--push", "--all", "origin")
    : null;
  const saved = fs.existsSync(prefs) ? read(prefs) : {};
  let repo = origin ? github(origin) : saved.repo;
  if (!repo || repo !== saved.repo || process.argv.includes("--setup")) {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      console.log(
        "This publishes the AURIX source to GitHub. Create the repository first.",
      );
      if (origin) {
        if (
          (await rl.question("Use this checkout's origin " + repo + "? [y/N] "))
            .trim()
            .toLowerCase() !== "y"
        )
          fail("Cancelled.");
      } else {
        repo = github(
          (
            await rl.question(
              "GitHub owner/repository (Enter for GamingCat9439/AURIX): ",
            )
          ).trim() || "GamingCat9439/AURIX",
        );
      }
    } finally {
      rl.close();
    }
  }
  repo = github(repo);
  const remote = "https://github.com/" + repo + ".git";
  fs.mkdirSync(home, { recursive: true });
  if (!local) {
    // Keep history between extracted updates without writing over source files.
    const cache = path.join(home, repo);
    if (!fs.existsSync(path.join(cache, ".git"))) {
      run("clone", "--no-checkout", remote, cache);
      env.GIT_DIR = path.join(cache, ".git");
      env.GIT_WORK_TREE = root;
      if (get("rev-parse", "--verify", "HEAD")) git(["read-tree", "HEAD"]);
    } else {
      env.GIT_DIR = path.join(cache, ".git");
      env.GIT_WORK_TREE = root;
    }
  } else if (!origin) git(["remote", "add", "origin", remote]);
  if (
    github(git(["remote", "get-url", "--push", "--all", "origin"])) !== repo ||
    github(git(["remote", "get-url", "origin"])) !== repo
  )
    fail("Origin changed. Check git remote -v.");
  const branch = git(["symbolic-ref", "--short", "HEAD"]);
  if (!branch || branch.startsWith("-")) fail("Check out a branch first.");
  console.log("Publishing " + repo + " / " + branch);
  if (get("rev-parse", "--verify", "MERGE_HEAD") || git(["ls-files", "-u"]))
    fail("Finish the merge first.");
  if (local && git(["diff", "--cached", "--name-only"]))
    fail("Commit or unstage existing staged edits first.");
  run("fetch", "origin", "--prune");
  const upstream = "refs/remotes/origin/" + branch;
  if (
    get("rev-parse", "--verify", upstream) &&
    get("merge-base", "--is-ancestor", upstream, "HEAD") === null
  )
    fail(
      "GitHub has changes. Merge them in a regular checkout before publishing.",
    );
  if (!get("config", "user.name"))
    git(["config", "--local", "user.name", "AURIX Contributor"]);
  if (!get("config", "user.email"))
    git(["config", "--local", "user.email", "contributor@aurix.invalid"]);
  fs.writeFileSync(prefs, JSON.stringify({ repo }) + "\n");
  // Only publish project paths. Never stage the whole working directory.
  const files = SOURCE_PATHS.filter((file) => fs.existsSync(file));
  for (const file of files) {
    if (
      path.relative(fs.realpathSync(file), path.resolve(file)) ||
      !fs.lstatSync(file).isFile()
    )
      fail("Check linked path: " + file);
  }
  git(["add", "--", ...files]);
  const changes = git(["diff", "--cached", "--name-only"]);
  if (changes) {
    console.log(changes);
    run(
      "commit",
      "-m",
      "Update AURIX " + pkg.version + " - " + new Date().toISOString(),
    );
  }
  // Retry a previous failed push even if there is no new commit.
  run("push", "--set-upstream", "origin", "HEAD:refs/heads/" + branch);
  console.log("Up to date: https://github.com/" + repo);
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
