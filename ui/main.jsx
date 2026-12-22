import { examples } from "../app/catalog.mjs";
import React, { useLayoutEffect, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUp,
  AudioLines,
  Camera,
  ChevronRight,
  Command,
  Cpu,
  Database,
  Download,
  FileImage,
  Hand,
  History,
  Layers,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minus,
  Monitor,
  MousePointer2,
  PanelTop,
  Pause,
  Pencil,
  Play,
  Plus,
  Power,
  RefreshCw,
  Settings,
  Shield,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  Workflow,
  X,
} from "lucide-react";
import {
  api,
  listen,
  stopAll,
  stopCamera,
  stopMic,
  stopVoice,
  speak,
  preview,
  video,
  picture,
  camera,
} from "./media.mjs";
import { Core } from "./Core";
import "./style.css";

let data, fail;
const get = () => data;
const call = (...args) =>
  api(...args).catch((e) => {
    fail(e.message);
  });
const update = (patch) => call("config", { ...data.c, ...patch });
const frame = (v) => call("window", v);
const nav = {
  Assistant: AudioLines,
  Routines: Workflow,
  Memory: Database,
  Activity: History,
};
const categories = [
  "General",
  "Intelligence",
  "Voice",
  "AirTouch",
  "Privacy",
  "Appearance",
  "Integrations",
  "Plugins",
  "About",
];
function Navigation({ page, go }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const bar = ref.current;
    const updateLine = () => {
      const active = bar.querySelector(".active");
      if (!active) return;
      bar.style.setProperty("--tab-x", active.offsetLeft + 12 + "px");
      bar.style.setProperty("--tab-width", active.offsetWidth - 24 + "px");
    };
    updateLine();
    const observer = new ResizeObserver(updateLine);
    for (const child of bar.children) observer.observe(child);
    return () => observer.disconnect();
  }, [page]);
  return (
    <nav ref={ref} className={page in nav ? "selected" : ""}>
      {Object.entries(nav).map(([name, I]) => (
        <Button
          key={name}
          icon={I}
          aria-current={page === name ? "page" : undefined}
          className={page === name ? "active" : ""}
          onClick={() => go(name)}
        >
          {name}
        </Button>
      ))}
    </nav>
  );
}
function Button({ icon: Icon, label, children, className = "", ...props }) {
  return (
    <button title={label} aria-label={label} className={className} {...props}>
      {Icon && <Icon />}
      {children}
    </button>
  );
}
function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 42 36" width="36" fill="currentColor">
        <path d="M0 35 19 2Q21-1 23 2L42 35H34L21 12 8 35ZM12 35 21 19 25 26 20 35ZM24 35 28 28 32 35Z" />
      </svg>
      AURIX
    </div>
  );
}
function Field({ label, children, hint }) {
  return (
    <div className="field">
      <div>
        <strong>{label}</strong>
        {hint && <p>{hint}</p>}
      </div>
      {children}
    </div>
  );
}
function Toggle({ k, label, hint, disabled }) {
  let v = data.c[k];
  return (
    <Field label={label} hint={hint}>
      <button
        role="switch"
        aria-label={label}
        disabled={disabled}
        aria-checked={v}
        onClick={() => update({ [k]: !v })}
      >
        <span />
      </button>
    </Field>
  );
}
function Select({ k, label, list, hint }) {
  return (
    <Field label={label} hint={hint}>
      <select
        aria-label={label}
        value={data.c[k]}
        onChange={(e) =>
          update({
            [k]: e.target.value,
            ...(k === "provider" ? { model: "", vision: false } : {}),
          })
        }
      >
        {list.map((x) => (
          <option key={x.id ?? x} value={x.id ?? x}>
            {x.name ?? x}
          </option>
        ))}
      </select>
    </Field>
  );
}
function Range({ k, label, min, max, unit = "" }) {
  return (
    <Field label={label}>
      <label>
        {data.c[k]}
        {unit}
        <input
          aria-label={label}
          type="range"
          min={min}
          max={max}
          value={data.c[k]}
          onChange={(e) => update({ [k]: +e.target.value })}
        />
      </label>
    </Field>
  );
}
function Edit({ k, label, hint }) {
  return (
    <Field label={label} hint={hint}>
      <input
        key={data.c[k]}
        aria-label={label}
        defaultValue={data.c[k]}
        onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
        onBlur={(e) => {
          if (data.c[k] !== e.target.value)
            update({
              [k]: e.target.value.trim(),
              ...(k === "base" ? { model: "", vision: false } : {}),
            });
        }}
      />
    </Field>
  );
}
import { instantModel } from "../app/routing.mjs";
function Intelligence() {
  const { c } = data,
    [models, setModels] = useState([]),
    [key, setKey] = useState(""),
    [busy, setBusy] = useState(false);
  const plan = c.provider === "ChatGPT";
  useEffect(() => {
    setModels([]);
    setKey("");
  }, [c.provider, c.base]);
  async function discover(cmd) {
    setBusy(true);
    try {
      const list = await api(cmd);
      setModels(list);
      if (plan && c.instantOnly) {
        const id = instantModel(list)?.id || "";
        if (id !== c.model) await update({ model: id, vision: false });
      } else if (!list.some((m) => m.id === c.model))
        await update({ model: list[0].id, vision: false });
    } catch (e) {
      fail(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Select
        k="provider"
        label="Reasoning provider"
        list={["Offline", "ChatGPT", "Ollama", "Groq", "Compatible"]}
        hint="Local commands run first. Text access can be remembered per model."
      />
      {c.provider === "Offline" ? (
        <p>
          Text commands, routines, speech and AirTouch work without a cloud
          account. Type “help” to see examples.
        </p>
      ) : (
        <>
          <p>
            {plan
              ? "Eligible Plus and Pro accounts can authorize plan usage. Your allowance and any enabled credits apply."
              : c.provider === "Ollama"
                ? "Connect to Ollama on this PC at 127.0.0.1:11434. Choose an installed local model."
                : "Your provider sets rate limits and pricing. Requests may incur charges. Use an endpoint you trust."}
          </p>
          <Toggle
            k="fallback"
            label="Automatic AI fallback"
            hint="Interpret unmatched commands and missing apps. Review suggested steps before execution."
          />
          {plan && (
            <Toggle
              k="instantOnly"
              label="Instant only"
              hint="Checks your account before sending. No silent switch to another model. Unlimited use in connected apps is unverified."
            />
          )}
          {plan && (
            <>
              <Field
                label={data.account || "Link your account"}
                hint={
                  data.sharing
                    ? "ChatGPT plan usage enabled"
                    : "Requires browser approval"
                }
              >
                <button
                  disabled={busy || c.privacy}
                  className="white"
                  onClick={() => discover("auth")}
                >
                  Continue with ChatGPT
                </button>
              </Field>
              <div className="actions">
                <button onClick={() => call("usage")}>Manage usage</button>
                {data.account && (
                  <button onClick={() => call("logout")}>
                    Disconnect locally
                  </button>
                )}
              </div>
            </>
          )}
          {c.provider === "Compatible" && (
            <Edit
              k="base"
              label="API base URL"
              hint="Include /v1. HTTPS or local loopback only."
            />
          )}
          {["Compatible", "Groq"].includes(c.provider) && (
            <Field
              label="API key"
              hint={
                data.key
                  ? "Encrypted key saved for this endpoint"
                  : "Stored with OS encryption"
              }
            >
              <div className="actions">
                <input
                  type="password"
                  autoComplete="off"
                  placeholder={data.key ? "Replace key" : "API key"}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
                <button
                  disabled={!key && !data.key}
                  onClick={async () => {
                    await call("key", key);
                    setKey("");
                  }}
                >
                  {key ? "Save" : "Remove"}
                </button>
              </div>
            </Field>
          )}
          <Field
            label="Model discovery"
            hint={
              models.length
                ? models.length + " models available"
                : "Test the connection without generating text."
            }
          >
            {busy ? (
              <button onClick={() => call("cancel")}>Cancel</button>
            ) : (
              <Button
                icon={RefreshCw}
                disabled={c.privacy || (plan && !data.sharing)}
                onClick={() => discover("models")}
              >
                Load models
              </Button>
            )}
          </Field>
          {plan && c.instantOnly ? (
            <Field
              label="Selected model"
              hint={
                models.length
                  ? instantModel(models)
                    ? "Available for this connection"
                    : "Instant unavailable. No other model will be used."
                  : "Load models to check access. Your previous model is inactive."
              }
            >
              <strong>{instantModel(models)?.name || "Instant only"}</strong>
            </Field>
          ) : models.length ? (
            <Field label="Selected model">
              <select
                aria-label="Model"
                value={c.model}
                onChange={(e) =>
                  update({ model: e.target.value, vision: false })
                }
              >
                {!models.some((m) => m.id === c.model) && (
                  <option value={c.model}>Choose a model</option>
                )}
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {plan && instantModel([m]) ? " · Instant" : ""}
                  </option>
                ))}
              </select>
            </Field>
          ) : plan ? (
            <p>{c.model}</p>
          ) : (
            <Edit k="model" label="Model ID" />
          )}
          {c.provider !== "Ollama" && (
            <Toggle
              k="vision"
              disabled={models.find((m) => m.id === c.model)?.vision === false}
              label="Enable image requests"
              hint="Use a vision model. Window control shares multiple images per approved message."
            />
          )}
          <Range k="context" label="Previous AI exchanges" min={0} max={8} />
          <Range
            k="timeout"
            label="Response timeout"
            min={10}
            max={180}
            unit=" s"
          />
          {!plan && (
            <Range
              k="tokens"
              label="Maximum output tokens"
              min={100}
              max={8192}
            />
          )}
        </>
      )}
    </>
  );
}
function Devices({ kind }) {
  const [list, set] = useState([]),
    isMic = kind === "mic";
  useEffect(() => {
    navigator.mediaDevices
      .enumerateDevices()
      .then((items) =>
        set(
          items
            .filter(
              (i) =>
                i.kind === (isMic ? "audioinput" : "videoinput") && i.deviceId,
            )
            .map((i, n) => ({
              id: i.deviceId,
              name: i.label || "Device " + (n + 1),
            })),
        ),
      )
      .catch(() => {});
  }, [data.grants.join()]);
  return (
    <Select
      k={kind}
      label={isMic ? "Microphone" : "Camera"}
      list={[{ id: "", name: "System default" }, ...list]}
      hint="Device names appear after access is granted. Restart capture after changing."
    />
  );
}
function AirTouch() {
  const ref = useRef(),
    [pose, set] = useState("Starting…"),
    { c, armed } = data,
    enabled = data.grants.includes("camera");
  useEffect(() => {
    if (enabled) ref.current?.appendChild(preview);
  }, [enabled]);
  const list = [
    "Off",
    "Play / pause",
    "Next track",
    "Quieter",
    "Louder",
    "Switch window",
    "Overlay",
    "Dismiss",
  ];
  return (
    <>
      <p>
        Keep one hand inside the frame. Check the landmarks first. Press Ctrl +
        Shift + F12 to stop all sensors immediately.
      </p>
      <div className="actions">
        <Button
          disabled={c.privacy}
          icon={Camera}
          onClick={() =>
            enabled
              ? stopCamera()
              : camera(get, set, fail).catch((e) => fail(e.message))
          }
        >
          {enabled ? "Stop camera" : "Preview camera"}
        </Button>
        {enabled && (
          <button className="primary" onClick={() => call("arm", !armed)}>
            {armed ? "Disarm" : "Enable gestures"}
          </button>
        )}
      </div>
      {enabled && (
        <div className="preview" ref={ref}>
          <span>{pose}</span>
          <div style={{ inset: c.margin + "%" }} />
        </div>
      )}
      <Devices kind="camera" />
      <Select k="hand" label="Active hand" list={["Either", "Left", "Right"]} />
      <Range
        k="confidence"
        label="Confidence · restart preview to apply"
        min={40}
        max={95}
        unit="%"
      />
      <Range k="margin" label="Tracking inset" min={0} max={35} unit="%" />
      <Range
        k="fps"
        label="Camera rate · restart preview to apply"
        min={5}
        max={30}
        unit=" fps"
      />
      <Range k="smooth" label="Smoothing" min={0} max={85} unit="%" />
      <Range
        k="dwell"
        label="Activation delay"
        min={200}
        max={1500}
        unit=" ms"
      />
      <Toggle k="pointer" label="Point to move cursor" />
      <Toggle
        k="pinch"
        label="Pinch to press and drag"
        disabled={!c.pointer}
        hint="Hold through the delay, then release to click."
      />
      <Toggle
        k="scroll"
        label="Scroll with three fingers"
        hint="Curl your index finger and move vertically."
      />
      {["palm", "fist", "victory"].map((k) => (
        <Select
          key={k}
          k={k}
          label={{ palm: "Open palm", fist: "Fist", victory: "V sign" }[k]}
          list={list}
        />
      ))}
    </>
  );
}
function SettingsPage({ tab, setTab, mic }) {
  const { c } = data,
    [voices, setVoices] = useState([]);
  return (
    <div className="settings">
      <aside>
        {categories.map((x) => (
          <button
            className={x === tab ? "sel" : ""}
            key={x}
            onClick={() => setTab(x)}
          >
            {x}
            <ChevronRight />
          </button>
        ))}
      </aside>
      <article key={tab}>
        <h1>{tab}</h1>
        {tab === "General" && (
          <>
            <Select
              k="shortcut"
              label="Overlay shortcut"
              list={[
                "Alt+Space",
                "Control+Shift+Space",
                "Alt+Shift+A",
                "Control+Shift+O",
              ]}
            />
            <Toggle
              k="tray"
              label="Close to tray"
              hint="Closing stops sensors. Timers keep running."
            />
            <Toggle
              k="notifications"
              label="Windows notifications"
              hint="Show timer labels in notifications."
            />
            <Toggle
              k="login"
              disabled={!data.win32}
              label="Start with Windows"
            />
            <Field label="Setup">
              <button onClick={() => update({ welcome: true })}>
                Replay welcome
              </button>
            </Field>
            <Field label="Stop all background work">
              <Button icon={Power} onClick={() => frame("quit")}>
                Exit AURIX
              </Button>
            </Field>
          </>
        )}
        {tab === "Intelligence" && <Intelligence />}
        {tab === "AirTouch" && <AirTouch />}
        {tab === "Voice" && (
          <>
            <p>
              Windows desktop speech recognition runs locally. Press Ctrl +
              Shift + M to start a single utterance. Continuous listening stops
              on exit.
            </p>
            <Devices kind="mic" />
            <Edit k="wake" label="Wake phrase" />
            <Range k="threshold" label="Speech threshold" min={3} max={100} />
            <Range
              k="conversation"
              label="Follow-up window"
              min={0}
              max={90}
              unit=" s"
            />
            <Field
              label="Continuous listening"
              hint="Say the wake phrase before a request."
            >
              <button disabled={c.privacy} onClick={() => mic("wake")}>
                {data.grants.includes("microphone")
                  ? "Stop listening"
                  : "Start wake mode"}
              </button>
            </Field>
            <Toggle k="tts" label="Speak replies" />
            <Field label="Windows voices">
              <button
                onClick={async () => {
                  let v = await call("voices");
                  if (v) setVoices(v.split("\n"));
                }}
              >
                Find voices
              </button>
            </Field>
            <Select
              k="voice"
              label="Voice"
              list={[
                { id: "", name: "Default" },
                ...new Set([...voices, c.voice].filter(Boolean)),
              ]}
            />
            <Range k="speed" label="Speech speed" min={-5} max={5} />
            <button
              onClick={() =>
                speak("Hello. AURIX is ready.").catch((e) => fail(e.message))
              }
            >
              Test voice
            </button>
          </>
        )}
        {tab === "Privacy" && (
          <>
            <Toggle
              k="privacy"
              label="Privacy mode"
              hint="Stops sensors and AI, clears this session and skips scheduled routines."
            />
            <Toggle
              k="history"
              label="Action history"
              hint="Turning this off clears all activity records."
            />
            <Toggle
              k="persist"
              label="Persistent memory"
              hint="Facts, aliases, notes and tasks stay on this device."
            />
            <Toggle
              k="quick"
              label="Quick commands"
              hint="Skip prompts for direct app launches, HTTPS, searches, folders, clipboard writes, media and windows. Includes spoken commands."
            />
            <Field
              label="AI text requests"
              hint={
                data.textAllowed
                  ? "Allowed for " + c.provider + " · " + c.model
                  : "Choose Always allow on your first text request."
              }
            >
              {data.textAllowed && (
                <button onClick={() => call("revokeText")}>Ask again</button>
              )}
            </Field>
            <h2>Other permissions</h2>
            {c.allow.length ? (
              c.allow.map((k) => (
                <Field key={k} label={k}>
                  <button
                    onClick={() =>
                      update({ allow: c.allow.filter((a) => a !== k) })
                    }
                  >
                    Revoke
                  </button>
                </Field>
              ))
            ) : (
              <p>Images always require confirmation.</p>
            )}
          </>
        )}
        {tab === "Appearance" && (
          <>
            <Field label="Accent color">
              <input
                type="color"
                aria-label="Accent color"
                value={c.accent}
                onChange={(e) => update({ accent: e.target.value })}
              />
            </Field>
            <Range k="size" label="Text size" min={13} max={20} unit=" px" />
            <Toggle k="contrast" label="High contrast" />
            <Toggle k="reduce" label="Reduce motion" />
            <Toggle
              k="eco"
              label="Low power core"
              hint="Lower canvas resolution and refresh rate."
            />
          </>
        )}
        {tab === "Integrations" && (
          <>
            <Toggle
              k="audio"
              label="Windows media controls"
              hint="Volume, mute, next, previous and playback toggle."
            />
            <p>
              Media controls use the system playback session. No streaming
              account is required.
            </p>
          </>
        )}
        {tab === "Plugins" && (
          <>
            <p>
              Install local JSON command packs. Only clock, system status,
              calculations and help are available to plugins.
            </p>
            <button onClick={() => call("install")}>Import manifest</button>
            {data.plugins.map((p) => (
              <Field
                key={p.id}
                label={p.name + " · " + p.version}
                hint={p.commands
                  .map((x) => x.phrase + " → " + x.command)
                  .join(" · ")}
              >
                <button onClick={() => call("plugin", p.id)}>
                  {p.enabled ? "Disable" : "Enable"}
                </button>
                <Button
                  label="Uninstall"
                  icon={Trash2}
                  onClick={() => call("uninstall", p.id)}
                />
              </Field>
            ))}
          </>
        )}
        {tab === "About" && (
          <>
            <Brand />
            <p>Version {data.version} · Windows x64 · MIT</p>
            <p>
              Built with Electron, React, MediaPipe and Windows speech. See
              THIRD-PARTY.txt in the installation folder for acknowledgments.
            </p>
            <button onClick={() => call("diagnostics")}>
              Export sanitized diagnostics
            </button>
          </>
        )}
      </article>
    </div>
  );
}
function Library({ page, go }) {
  const mem = page === "Memory",
    routine = page === "Routines",
    [edit, set] = useState(null),
    [filter, search] = useState("");
  const items = mem ? data.facts : routine ? data.routines : data.history;
  const patch = (x) => set({ ...edit, ...x });
  const save = async (e) => {
    e.preventDefault();
    try {
      await api(mem ? "save" : "routine", edit);
      set(null);
    } catch (e) {
      fail(e.message);
    }
  };
  return (
    <article className="library">
      <div className="row">
        <h1>{page}</h1>
        <div className="actions">
          {mem && (
            <>
              <Button icon={Download} onClick={() => call("export")}>
                Export
              </Button>
              <button onClick={() => call("erase")}>Clear</button>
            </>
          )}
          {mem || routine ? (
            <Button
              icon={Plus}
              className="primary"
              onClick={() =>
                set(
                  mem
                    ? { kind: "fact", name: "", value: "", id: Date.now() }
                    : {
                        name: "",
                        id: Date.now(),
                        enabled: true,
                        steps: [""],
                        at: "",
                        key: "",
                      },
                )
              }
            >
              New {mem ? "memory" : "routine"}
            </Button>
          ) : (
            <button onClick={() => call("history")}>Clear history</button>
          )}
        </div>
      </div>
      <p>
        {mem
          ? "Facts stay on this device. Aliases turn a custom phrase into one local command."
          : routine
            ? "Run a sequence by typing or saying its name. Schedules use local time while AURIX is running."
            : "Recent local actions and provider requests. Conversation text is excluded."}
      </p>
      {edit && (
        <form className="edit" onSubmit={save}>
          {mem && (
            <select
              value={edit.kind}
              onChange={(e) => patch({ kind: e.target.value })}
            >
              <option value="fact">Fact</option>
              <option value="alias">Alias</option>
            </select>
          )}
          <input
            autoFocus
            required
            maxLength={120}
            placeholder={
              mem
                ? edit.kind === "fact"
                  ? "A fact to remember"
                  : "Your phrase"
                : "Routine name"
            }
            value={edit.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
          {mem ? (
            edit.kind === "alias" && (
              <input
                required
                placeholder="Command, e.g. system status"
                value={edit.value}
                onChange={(e) => patch({ value: e.target.value })}
              />
            )
          ) : (
            <>
              {edit.steps.map((x, i) => (
                <div className="actions" key={i}>
                  {i + 1}
                  <input
                    required
                    maxLength={180}
                    placeholder="Offline command, e.g. open Spotify"
                    value={x}
                    onChange={(e) =>
                      patch({
                        steps: edit.steps.map((s, j) =>
                          i === j ? e.target.value : s,
                        ),
                      })
                    }
                  />
                  <Button
                    type="button"
                    disabled={edit.steps.length === 1}
                    label="Remove step"
                    icon={Minus}
                    onClick={() =>
                      patch({ steps: edit.steps.filter((_, j) => i !== j) })
                    }
                  />
                </div>
              ))}
              <Button
                type="button"
                icon={Plus}
                disabled={edit.steps.length >= 12}
                onClick={() => patch({ steps: [...edit.steps, ""] })}
              >
                Add step
              </Button>
              <div className="actions">
                <label>
                  Daily{" "}
                  <input
                    type="time"
                    value={edit.at}
                    onChange={(e) => patch({ at: e.target.value })}
                  />
                </label>
                <select
                  value={edit.key}
                  onChange={(e) => patch({ key: e.target.value })}
                >
                  <option value="">No shortcut</option>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n}>Control+Alt+{n}</option>
                  ))}
                </select>
              </div>
            </>
          )}
          <div className="actions">
            <button className="primary">Save</button>
            <button type="button" onClick={() => set(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {mem && (
        <input
          placeholder="Search memory"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {!items.length && !edit && (
        <div className="empty">
          {mem
            ? "No saved memories."
            : routine
              ? "Create your first routine with “time” and “system status”."
              : "Run a command to see it here."}
        </div>
      )}
      {items
        .filter((x) =>
          JSON.stringify(x).toLowerCase().includes(filter.toLowerCase()),
        )
        .map((x, i) => (
          <Field
            key={x.id || i}
            label={x.name || x.action}
            hint={
              mem
                ? x.kind === "alias"
                  ? x.value
                  : "Fact"
                : routine
                  ? x.steps.join(" → ") +
                    (x.at ? " · " + x.at : "") +
                    " " +
                    x.key
                  : new Date(x.at).toLocaleString()
            }
          >
            {routine && (
              <>
                <Button
                  label="Run"
                  icon={Play}
                  disabled={!x.enabled}
                  onClick={() => {
                    go("Assistant");
                    call("run", x.id);
                  }}
                />
                <button
                  onClick={() => call("routine", { ...x, enabled: !x.enabled })}
                >
                  {x.enabled ? "Disable" : "Enable"}
                </button>
              </>
            )}
            {mem || routine ? (
              <>
                <Button icon={Pencil} label="Edit" onClick={() => set(x)} />
                <Button
                  icon={Trash2}
                  label="Delete"
                  onClick={() => call(mem ? "forget" : "remove", x.id)}
                />
              </>
            ) : (
              x.result
            )}
          </Field>
        ))}
      {page === "Activity" && (
        <>
          <h2>Timers</h2>
          {!data.timers.length && <p>No active timers.</p>}
          {data.timers.map((t) => (
            <Field
              key={t.id}
              label={t.label}
              hint={new Date(t.due).toLocaleString()}
            >
              <button onClick={() => call("timer", t.id)}>Cancel</button>
            </Field>
          ))}
        </>
      )}
    </article>
  );
}
function Review({ image, done }) {
  const ref = useRef(),
    [box, set] = useState(null);
  const point = (e) => {
    const r = ref.current.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    ];
  };
  const [x, y, a, b] = box || [0, 0, 1, 1],
    w = Math.abs(a - x),
    h = Math.abs(b - y),
    left = Math.min(x, a),
    top = Math.min(y, b);
  function crop() {
    const img = ref.current,
      W = img.naturalWidth,
      H = img.naturalHeight;
    const cv = document.createElement("canvas");
    cv.width = w * W;
    cv.height = h * H;
    cv.getContext("2d").drawImage(
      img,
      left * W,
      top * H,
      w * W,
      h * H,
      0,
      0,
      cv.width,
      cv.height,
    );
    done(cv.toDataURL("image/jpeg", 0.84));
  }
  return (
    <div className="veil inspect">
      <div>
        <p>Drag to select the area to share.</p>
        <div
          className="region"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            set([...point(e), ...point(e)]);
          }}
          onPointerMove={(e) => {
            if (box && e.currentTarget.hasPointerCapture(e.pointerId))
              set([x, y, ...point(e)]);
          }}
        >
          <img draggable="false" alt="Full capture" ref={ref} src={image} />
          {box && (
            <div
              style={{
                left: left * 100 + "%",
                top: top * 100 + "%",
                width: w * 100 + "%",
                height: h * 100 + "%",
              }}
            />
          )}
        </div>
        <div className="actions">
          <button
            disabled={!box || w < 0.02 || h < 0.02}
            className="primary"
            onClick={crop}
          >
            Crop image
          </button>
          <button onClick={() => done(image)}>Keep original</button>
        </div>
      </div>
    </div>
  );
}
function Commands({ choose, close }) {
  const [query, filter] = useState(""),
    [group, select] = useState("All");
  const sections = Object.entries(examples)
    .filter(([title]) => group === "All" || group === title)
    .map(([title, items]) => [
      title,
      items.filter((t) =>
        (title + " " + t).toLowerCase().includes(query.toLowerCase()),
      ),
    ])
    .filter(([, items]) => items.length);
  return (
    <div
      className="veil commandVeil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="catalog" role="dialog" aria-label="Command library">
        <div className="row">
          <h1>Commands</h1>
          <Button label="Close library" icon={X} onClick={close} />
        </div>
        <input
          autoFocus
          placeholder="Search commands and examples"
          value={query}
          onChange={(e) => filter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && sections.length) choose(sections[0][1][0]);
          }}
        />
        <div className="commandBody">
          <aside>
            {["All", ...Object.keys(examples)].map((g) => (
              <button
                key={g}
                className={g === group ? "sel" : ""}
                onClick={() => {
                  select(g);
                  filter("");
                }}
              >
                {g}
              </button>
            ))}
          </aside>
          <div className="results" key={group + query}>
            {!sections.length && <p>No matching commands</p>}
            {sections.map(([title, items]) => (
              <div key={title}>
                <h2>{title}</h2>
                {items.map((t) => (
                  <button key={t} onClick={() => choose(t)}>
                    {t}
                    <ChevronRight />
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
        <p>Select an example to edit it before sending.</p>
      </div>
    </div>
  );
}
function App() {
  const [library, browse] = useState(false);
  const [s, set] = useState(null),
    [page, go] = useState("Assistant"),
    [tab, setTab] = useState("General"),
    [text, type] = useState(""),
    [image, attach] = useState(""),
    [control, setControl] = useState(false),
    [windows, setWindows] = useState([]),
    [target, setTarget] = useState(""),
    [sources, list] = useState([]),
    [message, notify] = useState(""),
    [phase, status] = useState("Idle"),
    [delta, stream] = useState(""),
    [stats, metrics] = useState({}),
    [capture, setCapture] = useState(false),
    [review, inspect] = useState(false);
  const input = useRef(),
    file = useRef(),
    end = useRef(),
    timer = useRef();
  fail = (m) => {
    notify(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 6000);
  };
  const settings = (t) => {
    if (data.overlay) frame("overlay");
    setTab(t);
    go("Settings");
  };
  function send(t, img = "") {
    if (!t.trim()) return;
    if (!img && /^(?:help|commands|what can you do)[?!.]?$/i.test(t.trim())) {
      if (data.overlay) frame("overlay");
      browse(true);
      return;
    }
    if (
      !img &&
      /\b(on my screen|on the screen|this window|my desktop|my screen)\b/i.test(
        t,
      ) &&
      !data.c.privacy &&
      data.c.provider !== "Offline" &&
      !/^(open|search|move|snap|close|maximize|minimize|restore|focus|center) /i.test(
        t,
      )
    ) {
      type(t);
      setCapture(true);
      call("screen").then((a) => {
        if (a) list(a);
      });
      go("Assistant");
      return;
    }
    if (/^(cancel|stop)$/i.test(t)) return call("cancel");
    stopVoice();
    type("");
    attach("");
    inspect(false);
    list([]);
    stream("");
    status("Idle");
    go("Assistant");
    return call("submit", { text: t, image: img });
  }
  const mic = (mode = "once") =>
    listen(get, mode, (t) => send(t), fail).catch((e) => fail(e.message));
  useEffect(() => {
    const load = (v) => {
      data = v;
      set(v);
      if (v.c.privacy) {
        attach("");
        inspect(false);
        list([]);
        setCapture(false);
      }
      if (!v.busy) stream("");
    };
    const off = window.aurix.on((event, v) => {
      if (event === "state") load(v);
      if (event === "navigate") {
        if (categories.includes(v)) settings(v);
        else go(v);
      }
      if (event === "control") {
        if (v === "mic" && !data.c.privacy) mic();
        else {
          stopAll();
          attach("");
          inspect(false);
          list([]);
          setCapture(false);
          status("Idle");
        }
      }
      if (event === "metrics") metrics(v);
      if (event === "phase") status(v);
      if (event === "delta") stream(v);
      if (event === "read") speak(v).catch((e) => fail(e.message));
    });
    api("init")
      .then(load)
      .catch((e) => fail(e.message));
    const key = (e) => {
      if (e.key === "Escape") {
        if (document.querySelector(".commandVeil")) {
          browse(false);
          return;
        }
        call("cancel");
        if (data.overlay) frame("hide");
        else go("Assistant");
      }
      if (e.ctrlKey && e.key === "k") {
        e.preventDefault();
        if (data.overlay) frame("overlay");
        browse((v) => !v);
      }
      if (e.ctrlKey && e.code === "Space" && !e.repeat) {
        e.preventDefault();
        mic();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      off();
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [s?.chat, delta, page]);
  useEffect(() => {
    if (!control) return;
    if (page !== "Assistant" || s?.overlay || s?.c.privacy || s?.busy) {
      setControl(false);
      setTarget("");
      setWindows([]);
    }
  }, [page, s?.overlay, s?.c.privacy, s?.c.vision, s?.c.model, s?.busy]);
  if (!s) return <div>{message}</div>;
  data = s;
  const { c, overlay, busy, chat, grants } = s,
    isMic = grants.includes("microphone"),
    isCam = grants.includes("camera"),
    home = page === "Assistant" || overlay,
    compact = !!chat.length || overlay;
  const state = busy
    ? phase === "Idle"
      ? "Connecting"
      : phase
    : s.sensor !== "Idle"
      ? s.sensor
      : phase === "Stopped"
        ? "Stopped"
        : c.privacy
          ? "Private"
          : "Ready";
  const model = c.privacy
    ? "Privacy mode"
    : c.provider === "Offline"
      ? "Local only"
      : c.provider;
  const dismiss = () => {
    call("cancel");
    status("Idle");
  };
  async function handleFile(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (
      f.size > 15000000 ||
      !["image/png", "image/jpeg", "image/webp"].includes(f.type)
    )
      return fail("Choose a JPG, WebP or PNG under 15 MB.");
    const img = new Image();
    img.src = URL.createObjectURL(f);
    try {
      await img.decode();
      if (!data.c.privacy) attach(picture(img));
    } catch {
      fail("Could not read the image.");
    } finally {
      URL.revokeObjectURL(img.src);
    }
  }
  const readyForControl =
    c.provider !== "Offline" &&
    c.model &&
    (c.vision || c.provider === "Ollama");
  async function loadWindows() {
    setTarget("desktop");
    setWindows([]);
    const items = await call("targets");
    if (items) setWindows(items);
  }
  const composer = (
    <div className="compose">
      {control && !busy && (
        <section className="window-task">
          <div>
            <strong>Computer control</strong>
            <Button
              icon={X}
              className="plain"
              label="Exit computer control"
              onClick={() => setControl(false)}
            />
          </div>
          <p>
            One approval, no step limit.{" "}
            {target === "desktop"
              ? "Your model can see full screens and act across apps."
              : "Your model can see and control the selected window."}{" "}
            Stop with Ctrl + Shift + F12.
          </p>
          {!s.win32 ? (
            <p>Available on Windows.</p>
          ) : c.privacy ? (
            <p>Privacy mode is on.</p>
          ) : !readyForControl ? (
            <button onClick={() => settings("Intelligence")}>
              Choose a model and enable image requests
            </button>
          ) : (
            <div>
              <select
                aria-label="Window to control"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="desktop">Entire desktop · all displays</option>
                {windows.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Computer control timer"
                title="Maximum time per task"
                style={{ flex: "0 0 auto" }}
                value={c.controlMinutes}
                onChange={(e) =>
                  update({ controlMinutes: Number(e.target.value) })
                }
              >
                {[2, 5, 10, 20, 30].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
              <Button
                icon={RefreshCw}
                label="Refresh windows"
                onClick={loadWindows}
              />
            </div>
          )}
        </section>
      )}
      {image && (
        <div className="actions photo">
          <img src={image} alt="Image to share" />
          <button
            onClick={() => {
              if (overlay) frame("overlay");
              inspect(true);
            }}
          >
            Review & crop
          </button>
          <Button icon={X} label="Remove image" onClick={() => attach("")} />
        </div>
      )}
      {capture && (
        <div className="actions picker">
          <Button icon={FileImage} onClick={() => file.current.click()}>
            Image
          </Button>
          <Button
            icon={Monitor}
            onClick={async () => {
              let a = await call("screen");
              if (a) list(a);
            }}
          >
            Screen
          </Button>
          <Button
            icon={Camera}
            onClick={async () => {
              try {
                if (!isCam) await camera(get, () => {}, fail, false);
                if (video.videoWidth) attach(picture(video));
              } catch (e) {
                fail(e.message);
              } finally {
                if (!isCam) stopCamera();
                setCapture(false);
              }
            }}
          >
            Camera
          </Button>
        </div>
      )}
      {sources.length > 0 && (
        <select
          aria-label="Capture source"
          value=""
          onChange={async (e) => {
            const img = await call("capture", e.target.value);
            list([]);
            setCapture(false);
            if (img) attach(img);
          }}
        >
          <option value="" disabled>
            Choose a monitor or window
          </option>
          {sources.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      )}
      <input
        ref={file}
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          handleFile(e);
          setCapture(false);
        }}
      />
      <form
        className={"bar" + (busy ? " processing" : "")}
        onSubmit={(e) => {
          e.preventDefault();
          if (control) {
            if (
              !target ||
              !text.trim() ||
              busy ||
              c.privacy ||
              !readyForControl
            )
              return;
            stopVoice();
            stream("");
            status("Idle");
            call("controlTask", { text, target });
            type("");
            setControl(false);
            setTarget("");
            setWindows([]);
            return;
          }
          send(text, image);
        }}
      >
        <Button
          type="button"
          className="plain"
          icon={capture ? X : Plus}
          label="Attach an image"
          disabled={control || c.privacy || busy}
          onClick={() => {
            setCapture(!capture);
            list([]);
          }}
        />
        <input
          ref={input}
          aria-label="Command"
          autoFocus
          autoComplete="off"
          maxLength={control ? 2000 : 4096}
          value={text}
          onChange={(e) => type(e.target.value)}
          placeholder={
            control
              ? target === "desktop"
                ? "Describe what to do across apps…"
                : "Describe what to do in the selected window…"
              : isMic
                ? "Listening…"
                : overlay
                  ? "Ask AURIX…"
                  : "Type a command or ask AURIX…"
          }
        />
        {busy ? (
          <>
            {s.multi && (
              <Button
                type="button"
                label={s.paused ? "Resume routine" : "Pause routine"}
                icon={s.paused ? Play : Pause}
                onClick={() => call("pause")}
              />
            )}
            <Button
              label="Cancel"
              type="button"
              icon={Square}
              onClick={dismiss}
            />
          </>
        ) : (
          <>
            {!overlay && (
              <Button
                type="button"
                className={"plain " + (control ? "controlling" : "")}
                icon={MousePointer2}
                label="Computer control"
                aria-pressed={control}
                disabled={c.privacy || isMic || !!image}
                onClick={() => {
                  setControl(!control);
                  setCapture(false);
                  list([]);
                  setTarget("");
                  setWindows([]);
                  if (!control && s.win32 && readyForControl) loadWindows();
                  input.current?.focus();
                }}
              />
            )}
            <Button
              type="button"
              disabled={c.privacy || control}
              className={"plain " + (isMic ? "live" : "")}
              icon={isMic ? MicOff : Mic}
              label={
                isMic ? "Stop listening" : "Listen once · Ctrl + Shift + M"
              }
              onClick={() => mic()}
            />
            <Button
              className="primary submit"
              label="Send"
              icon={ArrowUp}
              disabled={
                !text.trim() ||
                (control &&
                  (!s.win32 ||
                    !target ||
                    !readyForControl ||
                    c.privacy ||
                    text.length > 2000))
              }
            />
          </>
        )}
      </form>
    </div>
  );
  return (
    <main
      className={[
        overlay ? "float" : "",
        c.contrast ? "contrast" : "",
        c.reduce ? "reduce" : "",
      ].join(" ")}
      style={{ "--accent": c.accent, fontSize: c.size }}
    >
      <header>
        <Brand />
        {!overlay && <Navigation page={page} go={go} />}
        <div className="tools">
          {overlay && (isCam || isMic || s.sensor === "Speaking") && (
            <Button icon={Square} className="live" onClick={dismiss}>
              {isCam ? "Camera" : "Voice"} on
            </Button>
          )}
          {!overlay && (
            <Button
              icon={Settings}
              className={page === "Settings" ? "live" : ""}
              label="Settings"
              onClick={() => settings("General")}
            />
          )}
          <Button
            icon={overlay ? Maximize2 : PanelTop}
            label={overlay ? "Expand" : "Floating assistant"}
            onClick={() => frame("overlay")}
          />
          {!overlay && (
            <>
              <i />
              <Button
                icon={Minus}
                label="Minimize"
                onClick={() => frame("min")}
              />
              <Button
                icon={Square}
                label="Maximize"
                onClick={() => frame("max")}
              />
            </>
          )}
          <Button
            icon={X}
            label="Close"
            onClick={() => frame(overlay ? "hide" : "close")}
          />
        </div>
      </header>
      {home ? (
        <section className={"home " + (compact ? "compact" : "")}>
          {!overlay && (
            <div className="meta">
              <button onClick={() => settings("Intelligence")}>
                <span className="dot" /> {model}
                <ChevronRight />
              </button>
              <div className="actions">
                {!!chat.length && (
                  <Button
                    icon={Plus}
                    onClick={() => {
                      call("clear");
                      status("Idle");
                    }}
                  >
                    New session
                  </Button>
                )}
                <Button
                  icon={Hand}
                  className={isCam ? "live" : ""}
                  onClick={() => settings("AirTouch")}
                >
                  {s.armed ? "Armed" : "AirTouch"}
                </Button>
                <Button
                  icon={c.tts ? Volume2 : VolumeX}
                  label="Speak replies"
                  onClick={() => {
                    stopVoice();
                    update({ tts: !c.tts });
                  }}
                />
              </div>
            </div>
          )}
          <div className="stage">
            <Core c={c} status={state} small={compact} />
            <div className="heading">
              <div className="eyebrow" key={state}>
                {state === "Ready" ? "System ready" : state}
              </div>
              {!compact && (
                <h1>
                  {state === "Ready"
                    ? "How can I help?"
                    : state === "Listening"
                      ? "I’m listening."
                      : state === "Private"
                        ? "Local commands only"
                        : state === "Stopped"
                          ? "Try another command"
                          : "AURIX"}
                </h1>
              )}
            </div>
          </div>
          {chat.length > 0 && (
            <div className="thread" aria-live="polite">
              {(overlay ? chat.slice(-1) : chat).map((x, i, arr) => (
                <div key={x.time} className="exchange">
                  <div className="ask">
                    <ChevronRight />
                    {x.text}
                  </div>
                  <div
                    className={x.failed ? "reply failed" : "reply"}
                    key={x.reply || delta ? "response" : "pending"}
                  >
                    {i === arr.length - 1 && delta
                      ? delta
                      : x.reply || (busy ? state + "…" : "")}
                  </div>
                </div>
              ))}
              <div ref={end} />
            </div>
          )}
          {composer}
          {!compact && (
            <div className="quick">
              {[
                [Cpu, "System status", "system status"],
                [Timer, "5 min timer", "timer 5 minutes"],
                [Layers, "List windows", "list windows"],
                [Command, "Commands", "help"],
              ].map(([I, name, t]) => (
                <Button key={name} icon={I} onClick={() => send(t)}>
                  {name}
                </Button>
              ))}
            </div>
          )}
        </section>
      ) : page === "Settings" ? (
        <SettingsPage tab={tab} setTab={setTab} mic={mic} />
      ) : (
        <Library page={page} key={page} go={go} />
      )}
      {!overlay && (
        <footer>
          <div>
            <Button
              icon={c.privacy ? Lock : Shield}
              onClick={() => update({ privacy: !c.privacy })}
            >
              {c.privacy ? "Privacy on" : "Privacy"}
            </Button>
            <i />
            {isMic || isCam || s.sensor === "Speaking" ? (
              <button className="live" onClick={dismiss}>
                {isMic ? "Mic on " : ""}
                {isCam ? "Camera on " : ""}
                {s.sensor === "Speaking" ? "Speaking " : ""}· Stop
              </button>
            ) : (
              <span>Mic & camera off</span>
            )}
          </div>
          <div>
            {s.timers.length > 0 && (
              <button onClick={() => go("Activity")}>
                <Timer />
                {s.timers.length}
              </button>
            )}
            <span>
              {stats.usage != null
                ? "CPU " + stats.usage + "%   RAM " + stats.ram + "%"
                : ""}
            </span>
            <i />
            <button onClick={() => frame("overlay")}>
              Overlay{" "}
              <kbd>
                {c.shortcut.replace("Control", "Ctrl").replaceAll("+", " + ")}
              </kbd>
            </button>
          </div>
        </footer>
      )}
      {library && (
        <Commands
          close={() => browse(false)}
          choose={(t) => {
            browse(false);
            go("Assistant");
            type(t);
            requestAnimationFrame(() => input.current?.focus());
          }}
        />
      )}
      {review && image && (
        <Review
          image={image}
          done={(img) => {
            attach(img);
            inspect(false);
          }}
        />
      )}
      {c.welcome && !overlay && (
        <div className="veil">
          <div className="welcome">
            <Brand />
            <h1>Your desktop, by voice or text.</h1>
            <p>
              Start offline with timers, calculations and desktop commands. AI,
              microphone and camera access are optional. Review permissions in
              Settings → Privacy.
            </p>
            <div className="actions">
              <button
                className="primary"
                onClick={() => update({ welcome: false })}
              >
                Start offline
              </button>
              <button
                onClick={() => {
                  update({ welcome: false });
                  settings("Intelligence");
                }}
              >
                Choose AI
              </button>
              <button
                onClick={() => {
                  update({ welcome: false });
                  settings("Voice");
                }}
              >
                Set up voice
              </button>
            </div>
          </div>
        </div>
      )}
      {(message || (s.error && !overlay)) && (
        <div className="toast" role="alert" onClick={() => notify("")}>
          {message || s.error}
        </div>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
