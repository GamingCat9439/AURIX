# AURIX 0.1.9 · Windows preview

The Windows app targets x64 with .NET Framework 4.8. Exit the old version in the tray before installation. No signing certificate is included. This update keeps the existing profile. Quick commands default on, including for spoken requests. See README.md and SECURITY.md before enabling continuous listening.

## Verification

The Electron motion test checked the moving navigation underline and idle orbit, then disabled motion through both system and app settings. The publisher logic ran against an isolated local Git remote using a fresh source copy, a second update, a no-change run and an existing checkout. It rejected a diverged branch. Native Windows batch execution and real GitHub authentication were not exercised. This build reuses the unchanged 0.1.8 Windows helper. The installer payload was compared with the unpacked build.


46 automated tests passed on Linux with Node 24, including parsing all 164 command examples, the requested Edge and web search sequence, correct URL escaping, local file search, calculations, text operations, permission boundaries, AI fallback and restricted actions.
 
The Electron test used a simulated Google page with an ad and two ranked links. It verified the outgoing query, both destinations and the fallback for a missing third result.

The exact conversational Edge sentence resolved to a single local website action and the expected microsoft-edge:https://gamingcat.eu/ URI in unit tests. Both provider formats were checked for separate instructions. The Electron smoke suite verified that the exact sentence reached the Windows-only Edge handler without a provider request. It also exercised the live UI under a virtual display. It opened the command picker, searched and inserted an example, performed local calculations, edited a crop, opened the overlay, saved memory and a routine, and ran the routine. A simulated HTTP provider returned streamed text and a math plan. A mocked Always allow response authorized text once. The second request and safe calculation ran without another prompt. A simulated default browser received the website and search URLs in order. The test added and completed a task, verified that denying a close request did not trigger an AI retry, cancelled a timer, enabled privacy mode and relaunched successfully.

The control tests checked single-batch typing, invalid inputs, cancellation, provider instructions and long tasks of 80 actions in each mode. An earlier 0.1.8 Electron run on Linux simulated a Notepad target, model and Windows bridge. The desktop simulation counted one approval for 15 pointer moves, a discarded stale action, two clicks and one paragraph after switching the timer to 20 minutes. The default browser and ranked search request ran against a simulated results page in both chat and desktop mode. In desktop mode it registered no control calls or prompts with Quick commands enabled. A simulated provider also matched the exact gamingcat.eu request and the browser mock received https://gamingcat.eu/. The .NET helper compiled against Framework 4.8. Real Windows interaction, focus changes, scaling and model accuracy remain unverified.

## Limitations

Windows installation, Edge dispatch, native media controls, speech accuracy, a physical camera, actual search service pages and live provider access remain unverified. Ranked searches read link addresses in an isolated session. Page layout changes or consent screens can prevent selection. Browser queries go to the requested service even when no AI provider is active. The availability of Instant depends on the connected account. The separate Windows helper and local MediaPipe model are bundled. See the command examples and app settings for scope.
