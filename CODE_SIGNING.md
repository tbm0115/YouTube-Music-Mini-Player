# Code signing policy

**Current status** — Releases through [v1.2.1](https://github.com/tbm0115/YouTube-Music-Mini-Player/releases/tag/v1.2.1) are unsigned. The project is preparing to apply to the [SignPath Foundation](https://signpath.org/). SignPath has not approved this project. No existing download carries a Foundation signature.

## Scope and responsibilities

This policy covers the Windows application and its setup executable. If accepted, the project will use the following attribution for Foundation-signed releases.

> Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Maintainer and committer** — [@tbm0115](https://github.com/tbm0115)
- **Reviewer for outside contributions** — [@tbm0115](https://github.com/tbm0115)
- **Release approver** — [@tbm0115](https://github.com/tbm0115)

Team members must enable multi-factor authentication on GitHub and SignPath. A maintainer reviews outside contributions before merging. The build service can submit a request. Only a human release approver may authorize signing after reviewing the source commit, workflow run, product and version.

## How releases are built

The [Windows workflow](.github/workflows/windows.yml) builds from this repository on GitHub-hosted runners using the locked app dependencies and runs the automated tests. Signing is opt-in for manual builds of `main`. The first request covers the packaged player. The second covers the installer built from that player. Third-party helpers and libraries are excluded from signing requests. The workflow does not publish releases automatically.

## Check a download

Use [GitHub Releases](https://github.com/tbm0115/YouTube-Music-Mini-Player/releases) and check the release notes for signing status. For a Foundation-signed release, open **Properties → Digital Signatures** on the installer, check for **SignPath Foundation** and verify the signature under **Details**. The release notes should also provide a SHA-256 checksum.

See the [privacy policy](PRIVACY.md) for information about YouTube Music, local settings, audio analysis and system media controls.
