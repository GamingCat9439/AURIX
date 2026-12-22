# Integration boundaries

## JSON command packs

Use Settings → Plugins → Import manifest. Select examples/desk.json or the copy beside the installed application, inspect the commands, approve and then enable the pack. Type “desk width” to convert 160 cm to inches. No automatic discovery from untrusted directories. Installed packs are loaded from SQLite at startup. Importing the same ID replaces its record in a disabled state.

A manifest must be at most 32 KiB. It needs a lowercase dotted id, name, three-part numeric version, api set to 1, permissions containing only local, and commands containing one to twenty phrase/command pairs. See the example for exact structure. The only approved outputs are local time, system, calculator and help commands. Executable code, extra properties and other capabilities are rejected. The activity log records installs, failures and calls when enabled. Use a unique phrase. Existing routine names and aliases take priority.

## AI provider contract

app/provider.mjs implements endpoint selection, account-aware model discovery, streaming parsing, request bounds, cancellation and authorization. Compatible uses a /v1 base with GET /models and POST /chat/completions. Streaming must include a final [DONE]. Redirects are rejected. Image support is opt-in. The Ollama adapter also checks /api/show for vision. ChatGPT uses its separate account catalog and Responses protocol. To introduce a provider, constrain its origins and schema, label pricing, document capabilities and cover error, cancellation and privacy paths.

## Other services

No printer, home automation, server administration or private music APIs are configured. The media integration controls Windows playback. Additional integrations need a public contract, least-privilege authentication, test fixtures and a revocation path.

## Optional MCP assessment

ChatGPT sign-in powers requests from AURIX. An MCP integration would instead offer tools to a client. The current build exposes no MCP tools or public server. A small future implementation could offer explicit read-only tools such as converting units, with input validation, user approval, quotas and no desktop-control endpoint. The OAuth listener is short-lived and cannot serve MCP.

References

- https://developers.openai.com/siwc/token-sharing-open-source/sign-in
- https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference
- https://developers.openai.com/api/docs/guides/tools-connectors-mcp
- https://console.groq.com/docs/openai
- https://docs.ollama.com/api/openai-compatibility
- https://learn.microsoft.com/dotnet/api/system.speech.recognition.speechrecognitionengine
- https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js
