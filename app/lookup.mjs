import { BrowserWindow, session } from "electron";
import { destination } from "./results.mjs";

// This runs in an isolated world. Only return link addresses, never page text.
function readLinks(selector) {
  const links = new Set();
  for (const node of document.querySelectorAll(selector)) {
    const a = node.closest("a[href]");
    if (
      !a ||
      !node.getClientRects().length ||
      a.closest(
        '#tads,#bottomads,.b_ad,.result--ad,[data-text-ad],[data-ta-slot],[aria-hidden="true"]',
      )
    )
      continue;
    links.add(a.href);
    if (links.size === 10) break;
  }
  return [...links];
}
const selectors = {
  google: "#search a[href] h3, #rso a[href] h3",
  bing: "#b_results li.b_algo h2 a[href]",
  duckduckgo: ".result__body a.result__a",
};
export async function lookup(engine, url, rank, signal) {
  if (!Object.hasOwn(selectors, engine)) return null;
  if (engine === "duckduckgo")
    url = url.replace("duckduckgo.com/", "html.duckduckgo.com/html/");
  const origin = new URL(url).origin;
  const ses = session.fromPartition("aurix-results");
  ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on("will-download", deny);
  function deny(e) {
    e.preventDefault();
  }
  ses.webRequest.onBeforeRequest((d, cb) =>
    cb({
      cancel:
        !d.url.startsWith(origin + "/") ||
        !["mainFrame", "script", "stylesheet", "xhr"].includes(d.resourceType),
    }),
  );
  const view = new BrowserWindow({
    show: false,
    width: 1280,
    height: 840,
    webPreferences: {
      session: ses,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });
  const wc = view.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", deny);
  wc.on("will-redirect", deny);
  const close = () => {
    if (!view.isDestroyed()) view.destroy();
  };
  const timer = setTimeout(close, 8500);
  signal.addEventListener("abort", close, { once: true });
  try {
    signal.throwIfAborted();
    await view.loadURL(url);
    const code =
      "(" +
      readLinks.toString() +
      ")(" +
      JSON.stringify(selectors[engine]) +
      ")";
    for (let i = 0; i < 8; i++) {
      const links = await wc.executeJavaScriptInIsolatedWorld(1001, [{ code }]);
      if (links.length >= rank) return destination(links[rank - 1], engine);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  } catch {
    signal.throwIfAborted();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", close);
    close();
    ses.removeListener("will-download", deny);
  }
  return null;
}
