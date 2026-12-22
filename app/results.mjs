const ordinals = [
  "top",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
];
export function resultRequest(text) {
  const match = text.match(
    /^(?:click(?: on)?|open|visit|go to|follow|select|choose|pick) (?:the )?(?:(\w+) (?:search )?(?:result|link|hit|one)|(?:search )?(?:result|link|hit) (?:number )?#?(\d+))(?: (?:in|using|with) (?:microsoft )?(edge))?[.!?]?$/i,
  );
  if (!match) return null;
  const word = (match[1] || match[2]).toLowerCase();
  const rank = /^(?:[1-9]|10)(?:st|nd|rd|th)?$/.test(word)
    ? parseInt(word)
    : ordinals.indexOf(word);
  return rank < 0 ? null : { rank: rank || 1, edge: !!match[3] };
}
export function splitResult(text) {
  const match = text.match(
    /^(.+?)(?:[.!?,;]?\s+(?:and then|and|then|after that)[,:]?\s+|[.!?;,]\s+)((?:click|open|visit|go to|follow|select|choose|pick) .+)$/i,
  );
  if (!match) return null;
  const request = resultRequest(match[2]);
  return request && { ...request, text: match[1] };
}
export function destination(raw, engine) {
  try {
    let url = new URL(raw);
    if (
      engine === "google" &&
      url.hostname === "www.google.com" &&
      url.pathname === "/url"
    )
      url = new URL(url.searchParams.get("url") || url.searchParams.get("q"));
    if (
      engine === "duckduckgo" &&
      /^(?:html\.)?duckduckgo\.com$/.test(url.hostname) &&
      url.pathname === "/l/"
    )
      url = new URL(url.searchParams.get("uddg"));
    if (
      engine === "bing" &&
      url.hostname === "www.bing.com" &&
      url.pathname === "/ck/a"
    ) {
      const u = url.searchParams.get("u");
      if (!u?.startsWith("a1")) return null;
      url = new URL(Buffer.from(u.slice(2), "base64url").toString());
    }
    const host = url.hostname.replace(/\.$/, "");
    if (
      url.protocol !== "https:" ||
      url.port ||
      url.username ||
      url.password ||
      url.href.length > 2048 ||
      !host.includes(".") ||
      /(?:^|\.)(?:localhost|local|internal|onion|doubleclick\.net|googleadservices\.com|googlesyndication\.com|bing\.com|duckduckgo\.com|www\.google\.com|consent\.google\.com|\d+)$/i.test(
        host,
      ) ||
      /\.(?:exe|cmd|bat|msi|scr|ps1|vbs|lnk|com|zip|iso|dmg|jar|apk)$/i.test(
        decodeURIComponent(url.pathname),
      )
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
