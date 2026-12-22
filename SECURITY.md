# Security Policy

## Supported versions

Security fixes target the latest stable release in the 1.x series, starting with the initial release, 1.0.0. The historical Python implementation in `legacy-python/` is not maintained for security fixes. Upgrade to the latest stable release before checking whether a problem still exists.

## Reporting a vulnerability

Do not use public issues for vulnerability details. Open the repository's [Security tab](https://github.com/Taxperia/UpdatePilot/security) and use **Report a vulnerability**. If that button is not available, open an [issue](https://github.com/Taxperia/UpdatePilot/issues/new) that only asks for a private contact channel, without describing the problem.

Include:

- The affected UpdatePilot version, Windows version, and architecture.
- A description of the issue and its security impact.
- Reproduction steps or a minimal proof of concept.
- Relevant logs with credentials, personal paths, and unrelated application data removed.
- Any suggested mitigation, if known.

Do not include access tokens or live secrets. Keep exploit details private until the maintainer has assessed the issue and coordinated a fix. Acknowledgment and remediation timing depend on maintainer availability; no response deadline or bounty is promised.

## Security model and limits

- The renderer runs with Node.js integration disabled, context isolation enabled, and sandboxing enabled. IPC requests are restricted to the application's main frame.
- Application discovery reads Windows application records. Downloaded installers are not executed automatically, including when automatic downloads are enabled.
- Direct downloads require HTTPS, including redirect targets. Incomplete or rejected downloads are removed.
- Node.js packages require a matching checksum from the publisher's official `SHASUMS256.txt` file. WinGet download hash verification remains enabled.
- Firefox packages require a matching checksum from Mozilla's `SHA256SUMS` file. GitHub asset SHA-256 digests are verified when provided. The evergreen Chrome installer, manual downloads and GitHub assets without a digest have no independent checksum; the interface and the history mark them as not verified. HTTPS and checksums do not establish that an installer is safe to execute.
- Release executables are not code signed. `SHA256SUMS.txt` detects a mismatch with the published artifact; it is not a digital signature or proof of publisher identity.
- User-assigned repositories and manual download URLs are chosen by the user. Verify the publisher and package before running an installer.
- Downloaded installers carry the Windows "downloaded from the internet" mark, so SmartScreen can check them when they are opened.
- An optional GitHub token is encrypted for the current Windows user before it is saved and is never sent to the renderer. If Windows encryption is unavailable, it is stored in plain text. A token without permissions is sufficient.

## Dependency checks

Install dependencies using the committed lockfile with `npm.cmd ci`. Maintainers can run `npm.cmd audit` and `npm.cmd test` before a release. An audit reports known dependency advisories; it does not establish that the application is free of vulnerabilities.
