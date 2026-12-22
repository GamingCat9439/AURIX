# Contributing to AURIX

Use Node 24, npm and Windows x64 for release testing. Follow README.md for setup. Run npm test, npm run compile and node tests/smoke.mjs. The desktop suite creates a temporary profile, exercises the interface and replaces documentation screenshots. Use a disposable interactive desktop. Review screenshots before committing.

Keep recognizers deterministic. Add tests for malformed data, denials, cancellation, multi-monitor behavior or offline errors where applicable. New capabilities should declare their permission and be off until requested. Keep credentials and full request bodies out of logs. Include the origin, checksum and license for new binary dependencies. Use npm run format to format JavaScript and CSS.

The app folder owns routing, permissions, providers and the native boundary. The ui folder owns React, audio and gesture interpretation. The native folder targets .NET Framework 4.8 and deliberately uses C# syntax supported by its in-box compiler. Keep scripts/installer.nsi aligned with package.json on version changes.
