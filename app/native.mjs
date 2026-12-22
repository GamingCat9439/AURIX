import { spawn, execFile } from "node:child_process";
import { createInterface } from "node:readline";
import path from "node:path";
import { promisify } from "node:util";
export class Bridge {
  seq = 0;
  pending = new Map();
  start() {
    if (process.platform !== "win32")
      throw Error("This feature requires Windows.");
    const child = (this.child = spawn(path.join(__dirname, "Bridge.exe"), [], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    }));
    const fail = () => {
      if (this.child !== child) return;
      this.child = null;
      for (const { reject } of this.pending.values())
        reject(Error("Windows helper stopped. Check .NET Framework 4.8."));
      this.pending.clear();
    };
    child.on("error", fail);
    child.on("exit", fail);
    child.stdin.on("error", fail);
    createInterface({ input: child.stdout }).on("line", (line) => {
      try {
        let { seq, error, value, code } = JSON.parse(line),
          item = this.pending.get(seq);
        if (!item) return;
        this.pending.delete(seq);
        if (error) item.reject(Object.assign(Error(error), { code }));
        else item.resolve(value);
      } catch {
        child.kill();
      }
    });
  }
  call(op, args = {}, timeout = 15000) {
    if (!this.child) this.start();
    if (this.pending.size > 10) throw Error("Windows helper busy.");
    const seq = ++this.seq;
    const child = this.child;
    const timer = setTimeout(() => child.kill(), timeout);
    return new Promise((resolve, reject) => {
      this.pending.set(seq, { resolve, reject });
      this.child.stdin.write(JSON.stringify({ seq, op, ...args }) + "\n");
    }).finally(() => clearTimeout(timer));
  }
  stop() {
    this.child?.stdin.end();
  }
}
export async function launch(target, signal) {
  if (process.platform !== "win32")
    throw Error("Opening installed apps requires Windows.");
  // The Start menu is the allowlist. Neither the query nor the result enters a shell script.
  const root = process.env.SystemRoot;
  const { stdout } = await promisify(execFile)(
    path.join(root, "System32/WindowsPowerShell/v1.0/powershell.exe"),
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress",
    ],
    { windowsHide: true, timeout: 8500, signal, maxBuffer: 2e6 },
  );
  const entries = [].concat(JSON.parse(stdout)),
    name = target.toLowerCase();
  let list = entries.filter((e) => e.Name.toLowerCase() === name);
  if (!list.length)
    list = entries.filter((e) => e.Name.toLowerCase().includes(name));
  if (!list.length)
    throw Object.assign(
      Error("No Start menu match. Use the installed app name."),
      { code: "APP_NOT_FOUND" },
    );
  if (list.length > 1)
    throw Error(
      "Which app? " +
        list
          .slice(0, 6)
          .map((x) => x.Name)
          .join(", "),
    );
  const item = list[0];
  if (!item.AppID || /[\r\n"\x00]/.test(item.AppID))
    throw Error("Unsupported app identifier.");
  signal.throwIfAborted();
  const child = spawn(
    path.join(root, "explorer.exe"),
    ["shell:AppsFolder\\" + item.AppID],
    { detached: true, stdio: "ignore" },
  );
  await new Promise((resolve, reject) => {
    child.once("spawn", resolve);
    child.once("error", reject);
  });
  child.unref();
  return "Launch requested for " + item.Name + ".";
}
