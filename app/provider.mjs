import { providerPayload } from "./routing.mjs";
import http from "node:http";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { once } from "node:events";
const issuer = "https://auth.openai.com",
  resource = "https://api.openai.com/v1";
const random = () => randomBytes(32).toString("base64url");
export const shared = (scope) =>
  typeof scope === "string" &&
  scope.split(/\s+/).includes("chatgpt.tokens.use.direct");
export function endpoint(c) {
  switch (c.provider) {
    case "ChatGPT":
      return resource;
    case "Groq":
      return "https://api.groq.com/openai/v1";
    case "Ollama":
      return "http://127.0.0.1:11434/v1";
    case "Compatible": {
      const u = new URL(c.base);
      if (
        (u.protocol !== "https:" &&
          !(
            u.protocol === "http:" &&
            ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)
          )) ||
        u.username ||
        u.password ||
        u.search ||
        u.hash
      )
        throw Error(
          "Use HTTPS or HTTP on localhost. No credentials in the URL.",
        );
      return u.href.replace(/\/$/, "");
    }
    default:
      throw Error(
        "Choose a provider in Settings → Intelligence, or type “help” for offline commands.",
      );
  }
}
async function request(url, signal, options = {}) {
  const r = await fetch(url, { ...options, signal, redirect: "error" }).catch(
    (e) => {
      signal.throwIfAborted();
      throw Error(
        "Connection failed. Check your internet connection or start the local server.",
      );
    },
  );
  if (!r.ok) {
    await r.body?.cancel();
    throw Error(
      {
        401: "Authorization failed. Reconnect or check your key.",
        403: "Account or model access denied.",
        429: "Usage limit reached. Check usage or retry later.",
        404: "Model or endpoint unavailable. Refresh models.",
        400: "Request unsupported. Check model and image support.",
      }[r.status] || "Service returned HTTP " + r.status,
    );
  }
  return r;
}
async function json(url, signal, options) {
  const r = await request(url, signal, options);
  let chunks = [],
    size = 0;
  for await (const part of r.body) {
    if ((size += part.length) > 2e6) throw Error("Service response too large.");
    chunks.push(part);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
async function token(form, signal) {
  return json(issuer + "/api/accounts/oauth/token", signal, {
    method: "POST",
    body: new URLSearchParams({ ...form, resource }),
  });
}
async function check(profile, t, signal, nonce) {
  if (!t.access_token || !t.refresh_token || !(t.expires_in > 0))
    throw Error("Missing OAuth credentials. Reconnect.");
  if (t.id_token || nonce) {
    const d = await json(issuer + "/.well-known/openid-configuration", signal);
    if (d.issuer !== issuer || new URL(d.jwks_uri).origin !== issuer)
      throw Error("Invalid identity service.");
    const { payload: p } = await jwtVerify(
      t.id_token,
      createRemoteJWKSet(new URL(d.jwks_uri)),
      {
        issuer,
        audience: profile.client,
        requiredClaims: ["sub", "exp"],
        algorithms: ["RS256"],
      },
    );
    if ((nonce && p.nonce !== nonce) || (profile.sub && profile.sub !== p.sub))
      throw Error("Account mismatch.");
    profile = { ...profile, sub: p.sub, email: p.email || "Connected account" };
  }
  signal.throwIfAborted();
  return {
    ...profile,
    ...t,
    scope: t.scope ?? profile.scope,
    expires: Date.now() + 1000 * t.expires_in,
  };
}
export async function authorize(vault, open, stop) {
  const signal = AbortSignal.any([stop, AbortSignal.timeout(180000)]);
  let p = vault.get("profile") || {},
    host = vault.get("host");
  if (!host) {
    host = "urn:uuid:" + randomUUID();
    vault.put("host", host);
  }
  const state = random(),
    nonce = random(),
    verifier = random();
  const server = http.createServer({
    maxHeaderSize: 16384,
    requestTimeout: 10000,
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening", { signal });
    const uri = "http://127.0.0.1:" + server.address().port + "/auth/callback";
    const params = new URLSearchParams({
      client_id: p.client || "dynamic_agent_client",
      ...(!p.client ? { agent_name_hint: "AURIX" } : {}),
      ext_agent_host_id: host,
      response_type: "code",
      redirect_uri: uri,
      scope:
        "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct",
      resource,
      state,
      nonce,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    });
    server.on("request", (req, res) => {
      let u;
      try {
        u = new URL(req.url, uri);
      } catch {}
      if (
        req.method !== "GET" ||
        req.headers.host !== new URL(uri).host ||
        u?.origin + u?.pathname !== uri ||
        u.searchParams.get("state") !== state
      ) {
        res.writeHead(400).end();
        return;
      }
      res
        .writeHead(200, {
          "Content-Type": "text/plain",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        })
        .end("Return to AURIX to check the connection.");
      server.emit("callback", u.searchParams);
    });
    const [q] = await Promise.all([
      once(server, "callback", { signal }).then(([q]) => q),
      open(issuer + "/api/accounts/authorize?" + params),
    ]);
    const client = q.get("client_id") || p.client,
      code = q.get("code");
    if (
      !client ||
      client === "dynamic_agent_client" ||
      (p.client && client !== p.client) ||
      !code ||
      q.has("error")
    )
      throw Error("Sign-in cancelled or registration invalid.");
    server.close();
    server.closeAllConnections();
    p = { ...p, client };
    vault.put("profile", p);
    const result = await token(
      {
        grant_type: "authorization_code",
        client_id: client,
        code,
        code_verifier: verifier,
        redirect_uri: uri,
      },
      signal,
    );
    const verified = await check(
      p,
      { ...result, scope: result.scope || "" },
      signal,
      nonce,
    );
    vault.put("profile", verified);
    if (!shared(verified.scope))
      throw Error(
        "Connected without plan usage. Review your permissions in ChatGPT.",
      );
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
async function headers(c, vault, signal) {
  let key = "";
  if (c.provider === "ChatGPT") {
    let p = vault.get("profile");
    if (!p?.access_token || !shared(p.scope))
      throw Error("Connect ChatGPT and enable plan usage first.");
    if (p.expires < Date.now() + 90000) {
      const t = await token(
        {
          grant_type: "refresh_token",
          client_id: p.client,
          refresh_token: p.refresh_token,
        },
        signal,
      );
      p = await check(p, t, signal);
      vault.put("profile", p);
      if (!shared(p.scope)) throw Error("Plan usage disabled.");
    }
    key = p.access_token;
  } else if (c.provider !== "Ollama")
    key = vault.get("key:" + endpoint(c)) || "";
  if (!key && c.provider === "Groq")
    throw Error("Save your Groq API key first.");
  return {
    "Content-Type": "application/json",
    ...(key ? { Authorization: "Bearer " + key } : {}),
  };
}
export function catalog(d) {
  return (d.models || d.data || [])
    .filter((m) => !m.visibility || m.visibility === "list")
    .slice(0, 1000)
    .map((m) => ({
      id: m.slug || m.id,
      name: m.display_name || m.id || m.slug,
      vision: Array.isArray(m.input_modalities)
        ? m.input_modalities.includes("image")
        : null,
    }))
    .filter((m) => typeof m.id === "string");
}
export async function models(c, vault, signal) {
  const d = await json(endpoint(c) + "/models", signal, {
    headers: await headers(c, vault, signal),
  });
  const list = catalog(d);
  if (!list.length)
    throw Error(
      "No models available. Install a model or check account access.",
    );
  return list;
}
export async function stream(body, plan, emit) {
  let pending = "",
    out = "",
    complete = false;
  const decoder = new TextDecoder();
  for await (const bytes of body) {
    pending += decoder.decode(bytes, { stream: true });
    if (pending.length > 2e6) throw Error("Stream event too large.");
    const lines = pending.split("\n");
    pending = lines.pop();
    for (let line of lines) {
      if (!line.startsWith("data:")) continue;
      let raw = line.slice(5).trim();
      if (!raw) continue;
      if (raw === "[DONE]") {
        if (!plan) complete = true;
        continue;
      }
      const d = JSON.parse(raw);
      if (
        d.error ||
        ["error", "response.failed", "response.incomplete"].includes(d.type)
      )
        throw Error("Provider could not complete the response.");
      if (d.type === "response.completed" && plan) complete = true;
      const part = plan
        ? d.type === "response.output_text.delta" && d.delta
        : d.choices?.[0]?.delta?.content;
      if (typeof part === "string") {
        out += part;
        if (out.length > 50000) throw Error("Reply too long.");
        emit(out);
      }
    }
    if (complete) break;
  }
  if (!complete || !out.trim())
    throw Error("Stream ended without a complete text response.");
  return out;
}
export async function ask(c, vault, turns, image, signal, emit, mode = "chat") {
  const plan = c.provider === "ChatGPT";
  if (!c.model) throw Error("Choose a model under Intelligence first.");
  const auth = await headers(c, vault, signal);
  if (image) {
    if (c.provider === "Ollama") {
      const d = await json("http://127.0.0.1:11434/api/show", signal, {
        method: "POST",
        headers: auth,
        body: JSON.stringify({ model: c.model }),
      });
      if (!d.capabilities?.includes("vision"))
        throw Error("This Ollama model does not advertise vision.");
    } else if (!c.vision)
      throw Error("Confirm image support in Intelligence first.");
  }
  const messages = turns.map((t) => ({ ...t })),
    last = messages.at(-1);
  if (image)
    last.content = plan
      ? [
          { type: "input_text", text: last.content },
          { type: "input_image", image_url: image },
        ]
      : [
          { type: "text", text: last.content },
          { type: "image_url", image_url: { url: image } },
        ];
  const payload = providerPayload(c, messages, mode);
  const response = await request(
    endpoint(c) + (plan ? "/responses" : "/chat/completions"),
    signal,
    { method: "POST", headers: auth, body: JSON.stringify(payload) },
  );
  return stream(response.body, plan, emit);
}
