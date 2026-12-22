# AURIX

A local-first Windows assistant for keyboard, voice and hand gestures. Start a timer, arrange an app and run a routine without signing in. Connect a model when you want help reasoning over text or a still image.

![AURIX desktop assistant](docs/Assistant.png)

**0.1.9 Windows preview.** The app and installer are unsigned. The desktop has been exercised on Linux. Native Windows behavior and live provider authorization still need verification. Read [the release report](REPORT.md) before relying on automation.

## Motion

The core has an orbiting marker. Navigation, settings, new messages, dialogs and toggles animate as they change. **Settings → Appearance → Reduce motion** or your system motion preference disables these effects. Eco mode pauses the idle orbit.

## Publish the source

Install Git for Windows with Git Credential Manager and Node.js 24. Create your GitHub repository first. Extract the source, then double-click **Push-AURIX.bat** beside package.json. Running this script commits and pushes immediately after setup. Confirm your checkout’s GitHub origin or enter the owner and repository for an extracted copy. Enter accepts GamingCat9439/AURIX. Use your browser to sign in if prompted. The script does not store passwords or tokens.

On later updates, double-click the BAT in the new source folder. The selected repository and a Git cache for extracted copies live in %LOCALAPPDATA%\AURIX-Publish. Use `Push-AURIX.bat --setup` to choose another repository for ZIPs. A regular checkout uses its current branch and origin. The script uses Git’s configured author when available and a generic local author otherwise. Check the name and email with `git config user.name` and `git config user.email` before publishing.

The BAT stages only existing files on its bundled source list. Add new paths to SOURCE_PATHS or commit additions and deletions yourself. It does not publish an installer or create a release. An existing checkout also pushes its unpushed commits. Use a dedicated AURIX repository, since matching paths can be updated. Merge remote changes in a normal checkout if the branch has diverged. The script never force-pushes.

## Install

Use Windows 11 x64 with .NET Framework 4.8 or later. Windows 10 x64 is a compatibility target. Allow about 400 MiB for application files, plus the installer and user profile. No Python, GPU, admin account or cloud subscription is needed for ordinary commands. Voice needs a Windows desktop speech recognizer and a compatible speech pack. AirTouch needs a webcam.

1. Run AURIX-Setup-0.1.9-x64.exe for a per-user installation. Alternatively, extract the full AURIX-Windows-0.1.9-x64.zip and launch AURIX.exe in the extracted folder.
2. Select **Start offline**. Type `help`, `calculate 18 * 7` or `timer 5 minutes`.
3. Try `open Spotify`. After the window appears, try `snap it left`. Window operations match visible titles. Use `list windows` when a title is ambiguous.
4. Open Settings for optional voice, AI and gestures. Select **Activity** to inspect actions and cancel timers. Right-click the tray icon to exit.

Both distributions store data in your Windows profile. The standalone ZIP skips installation. Uninstallation leaves settings and memory in place. If Windows reports an unknown publisher, check the hashes and source before deciding whether to install. Leave operating system protections enabled.

## Conversational requests

Try “Okay, so I want you to open up Edge and go to gamingcat.eu.” AURIX recognizes the request locally and sends the HTTPS address straight to Edge on Windows. The same command works with Quick commands off after the usual permission check.

The app supplies its identity and capabilities independently of conversation history. With AI fallback enabled, a model can answer ordinary questions or propose a validated action plan even when a request starts with unfamiliar wording. Normal text, raw JSON and image responses do not authorize actions. External plans require confirmation. Choose New session if old messages are confusing the model.

## Quick commands

Press **Ctrl + K** or click **Commands**. Search across 164 examples in eight groups. Selecting an example fills the input so you can change the wording. Press Enter to submit.

![Searchable examples](docs/Commands.png)

- **Open Edge and go to gamingcat.eu. Then search for the tastiest food in the UK.** Opens the website and a Google results page in Edge. For a site-specific search try “search this site for projects” after opening a website through AURIX. Browser searches send the query to the destination site. Plain searches open a results page.
- **Search for gamingcat eu and click on the first result.** AURIX looks for results 1–10 on Google, Bing or DuckDuckGo in a separate in-memory session. It skips recognized ads and opens the selected HTTPS address in your browser. Try “search Bing for Dutch recipes and open the second link”. Rankings can differ from your signed-in browser. Consent screens, unavailable results, unsupported engines or site changes can lead to the normal results page instead. Privacy mode blocks ranked lookups.
- **Search Modrinth for shaders** or **search YouTube for game music**. Search destinations also include maps, news, GitHub, Printables and Wikipedia. Weather, translation and definitions open browser results.
- **Add task try AirTouch**, **complete task 1**, **list tasks** and **take a note buy blue filament**. Notes and tasks have their own lists. Use show notes, remove note 1 or reopen task 1. Memory export and clearing include these lists.
- **Start stopwatch**, **lap stopwatch**, **check stopwatch**, **stop stopwatch**. A lap reports total elapsed time. Start focus session sets a 25-minute timer.
- **Time in Tokyo**, **15% of 240**, **count words in hello world**, **show displays**, **open downloads folder**, **open WiFi settings**.
- Chain up to 12 supported steps using “then” or “and then”. Use “wait 3 seconds” between launching and arranging an app. Wait accepts 1 through 12 seconds.

Quick commands are on by default for typed and spoken requests. Under Settings → Privacy you can turn them off to restore prompts for app, window, media, clipboard, folder and web actions. The system file picker still requires you to select the file or folder. Closing a window, removing tasks or notes, sending an image and AI-suggested external actions require review. When Always allow is selected, future AI text requests, speech transcripts sent to AI, fallback instructions and chosen AI context may use the selected endpoint and model without a dialog. Use Ask again in Privacy to revoke this. Provider charges and limits may apply.

## Everyday use

| Task | Example |
| --- | --- |
| Local utilities | `time`, `system status`, `convert 25 c to f`, `calculate (8 + 4) / 3` |
| Audio | `make it quieter`, `mute`, `set volume to 40%`, `next track` |
| Windows | `open sound settings`, `move Paint to monitor 2`, `center Paint`, `show desktop` |
| Documents | `open file`, `find files named invoice`, `open example.com` |
| Memory | `remember that I prefer metric units`, `what do you remember?` |
| Planning | `remind me to stretch in 20 minutes`, `time and then system status` |
| Optional AI | `suggest steps for a 25 minute focus timer and a reminder after 30 minutes` |

Play and pause use the Windows playback toggle. The search walks up to 10,000 entries below the selected directory, skips hidden dot names and symlinks, and returns at most 30 names. Only common image, PDF and plain-text files are supported in the open dialog.

In **Routines**, add one offline command per row. Say or type the routine name, click Run, assign a shortcut, or choose a daily time. Steps run in order and stop on failure. Pause applies between steps. Keep the app running for reminders and scheduling. AURIX checks timers again on restart. A missed daily schedule does not catch up.

![Routine builder result](docs/Routines.png)

| Shortcut | Action |
| --- | --- |
| Ctrl + Shift + Space | Toggle floating assistant, configurable |
| Ctrl + Shift + M | Start or stop one-shot voice input |
| Ctrl + Space | Start or stop one-shot input with the app focused |
| Ctrl + Shift + F12 | Emergency stop for sensors, speech and current request |
| Escape | Cancel and return to the assistant or hide the overlay |

![Floating assistant](docs/Overlay.png)

## Connect intelligence

**Settings → Intelligence** starts in Offline mode. Automatic AI fallback is on by default for unmatched desktop requests and missing Start menu apps. You can turn it off independently of ordinary chat. AURIX uses the selected provider only. It stops on denials, cancellation, and partial execution. AI suggestions are checked against an allowlist. Plans with external actions require review. Try “Open Edge and go to gamingcat.eu” for direct Edge routing without a model call.

**Instant only** defaults on for ChatGPT. Click Load models to check availability. AURIX checks the account catalog again before inference and uses a listed Instant model or the documented chat-latest alias. It stops if neither is available. To use another model, turn off Instant only, load the list and choose a model explicitly. Unlimited text chat inside ChatGPT does not guarantee unlimited use in a connected app. See [model discovery](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference) and [Instant alias](https://developers.openai.com/api/docs/models/chat-latest).
 Load models to check connectivity. A model listing does not prove that inference or image input is available. Choose Allow once or Always allow for text requests. Images require separate approval. Requests can use credits or incur charges under your provider's terms.

- **ChatGPT** — choose **Continue with ChatGPT**, complete browser authorization, grant plan usage if eligible and choose a discovered model. Check **Manage usage** for the shared allowance. Sign-in is implemented following the [official open-source client flow](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) and [Responses protocol](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference). This is separate from billing an OpenAI API account. AURIX has one local profile. Disconnect locally to remove it. Manage remote permissions from ChatGPT.
- **Ollama** — start the server on this computer and install a suitable model separately. Use Load models to discover it. Choose a local model for offline inference.
- **Groq** — save your own key, load models and choose one. Check current quotas and pricing with the service.
- **Compatible** — supply an OpenAI-compatible base URL, including /v1. An example for a local server is http://127.0.0.1:1234/v1. Remote addresses require HTTPS. The adapter expects streaming Chat Completions. A key, if configured, is bound to the exact normalized endpoint.

## Computer control on Windows

“Open my browser, then search on Google gamingcat eu. Click on the first link.” runs as a single ranked search in chat or Entire desktop mode. Quick commands can open the matching link directly in the default browser. If the result cannot be identified, the browser opens the clean results page.

For visual control, if input or geometry changes before an action, AURIX discards the stale plan and checks for idle input. It can take a fresh screenshot and replan up to twice within the original timer. A fresh click is required before typing again. Focus loss, continued input or cancellation stops the task.

For a direct website request, type **Go to gamingcat.eu using AI** in chat. AURIX can check the destination with your configured model using text alone. It uses the address you provided even if the model suggests a different site. If the provider is unavailable, the local website command can still run.

For a visual task choose a vision model in **Settings → Intelligence**. Enable image requests (Ollama checks vision automatically). In the full Assistant window click the pointer beside the microphone. Choose **Entire desktop · all displays** for cross-app tasks or select a specific window for a narrower view. Try “Open Notepad, click the blank document and type a short greeting.” Read the one-time approval. **Ctrl + Shift + F12** or the floating Stop bar cancels future actions. Already delivered input stays in the app.

![Simulated desktop task](docs/TimerDemo.png)

Visual tasks have no step cutoff. The timer beside the target selector defaults to 10 minutes. Choose 2, 5, 10, 20 or 30 minutes per task. The timer setting persists. AURIX stops before a fourth consecutive identical action on an unchanged screenshot. The model receives the task, the last 24 completed control steps and a fresh screenshot of the selected window or current monitor per decision. Desktop mode starts on the primary display and lets the model switch displays. Other apps, messages, notifications and personal data may appear in these images. Provider limits and charges may apply. Keep the keyboard and mouse idle. Content can change while the model thinks. Avoid sensitive or untrusted content and supervise every task.

The helper supports pointer movement, left click, scrolling and single-line Unicode input up to 1,000 UTF-16 units per block. Desktop mode can use taskbar icons, switch between supported apps and request launches by name for Notepad, Edge, Calculator, Paint or File Explorer. Launching requires a matching Start menu entry. Typing requires a preceding click in the active app. Input is limited to supported processes. Terminals, elevated windows and protected system surfaces are outside the intended scope. The picker may show unsupported windows. Voice, routines and ordinary AI fallback cannot start visual control.

## Image questions

For vision, enable image requests only for a suitable model. With Ollama the adapter checks advertised vision capability. Use **+** to select a screenshot, camera still or desktop source, then **Review & crop**. Send a question with the preview attached. Desktop capture may include other content. Check the preview and outgoing context carefully.

![Intelligence settings](docs/Intelligence.png)

## Voice and AirTouch

Voice input uses the Windows desktop recognizer with local 16 kHz audio, an energy threshold and automatic end-of-speech detection. English commands work best with an English speech pack. Begin with the mic button. For continuous listening, start wake mode in Voice and say the configured phrase with your request. The phrase is matched against local dictation. It can miss unusual names. Use a short familiar phrase if needed. A follow-up window allows conversation without repeating the phrase.

AirTouch processes low-resolution video locally. Select **Preview camera** and position your hand inside the guide before enabling gestures. The model can locate two hands. One qualifying hand controls the desktop. Use the tracking inset and smoothing controls to tune it. Point with the index finger, then pinch through the delay and release to click. Keep pinching to drag. Pointer input is off by default. Change bindings to suit your setup. AURIX disarms when opening a confirmation prompt. Stop immediately with **Ctrl + Shift + F12**.

![AirTouch settings](docs/AirTouch.png)

## Privacy

Microphone and camera start off. No remote service runs by default. Conversation turns are session-only. The main process shares selected AI turns, your new prompt and the explicitly attached image for ordinary image questions. Computer control shares successive screenshots as explained above. Saved facts and other local command results stay local. Privacy mode stops sensors, cancels the active request, clears the session and prevents AI requests. Existing settings, manual memory, timers and routine definitions remain. Review [SECURITY.md](SECURITY.md) for credential storage, permissions, exports and residual risks.

## Build from source

Use Node.js 24 LTS x64 with npm, Windows PowerShell, .NET Framework 4.8 and NSIS 3 with Modern UI 2. Run the following in a terminal in this directory.

```bat
setup.bat
test.bat
dev.bat
```

Exit the app, then run `build.bat`. The output is `release\AURIX-Setup-0.1.9-x64.exe`. The folder `release\windows` can also be zipped as a unit. Set MAKENSIS to the compiler's full path if NSIS is installed outside the default locations. The source ships with the model and lockfile. Setup downloads pinned dependencies and the Electron runtime. The packaging script checks the Windows runtime against the Electron package's checksum manifest.

The UI uses React, esbuild and Canvas. Electron hosts the local command engine, built-in SQLite storage and model adapters. A small C# helper handles Windows desktop and speech calls through private pipes. This keeps the end-user installation independent of Python. The webcam model is loaded on demand.

Run `npm run compile` and `node tests/smoke.mjs` to exercise the interactive desktop suite. It replaces screenshots under docs. The GitHub workflow builds a Windows artifact on pushes and pull requests. It has not been run on GitHub in this release.

## Troubleshooting

- **No voice match** — install the matching Windows speech language, check desktop microphone permissions, select the input, restart listening, and adjust the threshold.
- **No camera** — check Windows camera access for desktop apps, close conflicting video apps and restart the preview. If the emergency shortcut is unavailable, desktop gestures remain disarmed.
- **No response** — check the selected endpoint and model, usage limits, local server state and the privacy setting. Lower the context limit or start a new session if a request is too large to preview.
- **Shortcut unavailable** — select another overlay shortcut or close the conflicting utility. Exit through the tray to release shortcuts.
- **App discovery fails** — verify the Start menu name. The listing depends on Windows PowerShell Get-StartApps. Local policy restrictions are respected.
- **Diagnostics** — Settings → About exports version, platform, resource measurements and counts. Check the file before sharing.

## Contribute and license

See [CONTRIBUTING.md](CONTRIBUTING.md), [plugin development](docs/EXTENSIONS.md) and [SECURITY.md](SECURITY.md). Priorities are native Windows hardware validation, signed releases, stronger speech matching, better multi-monitor targeting and additional tested integrations.

Original source is [MIT licensed](LICENSE). Third-party licenses remain applicable. The Windows build includes Electron and Chromium notices and THIRD-PARTY.txt. MediaPipe Tasks Vision and the [hand landmarker model](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) are supplied with the Apache 2.0 notice. AURIX is an independent project.
