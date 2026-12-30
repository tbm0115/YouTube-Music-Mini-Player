# Windows builds and SignPath Foundation

The [workflow](../.github/workflows/windows.yml) can build the Windows x64 installer before enrollment. It runs the app tests, packages the player, checks file metadata, builds NSIS from that exact player, and checks the installer. Signing requires separate approval and configuration. Neither mode publishes a GitHub release.

## Before applying

1. Review the rights to the name, icons and other bundled assets. Confirm the project's ISC license and third-party notices. Review the [Foundation terms](https://signpath.org/terms), [code signing policy](../CODE_SIGNING.md) and [privacy policy](../PRIVACY.md).
2. Enable MFA on GitHub and on SignPath when invited. Use the repository owner's account for release review.
3. On GitHub, open **Actions → Windows build and SignPath → Run workflow** on `main`. Leave signing unchecked. Keep the successful run URL as evidence. Pull requests also build without signing. The resulting `unsigned-installer` is for testing.
4. Apply at [SignPath Foundation](https://signpath.org/apply). Disclose the Electron packaging model. Ask the Foundation to confirm that the customized player executable with its embedded app archive integrity metadata and the NSIS installer are eligible. The app includes upstream runtime components. They are excluded from the signature requests.
5. After acceptance, update the status in the README and signing policy. Link the policy on each download and release page and include the Foundation attribution. Identify exactly which files have been signed.

## After approval

Follow the Foundation's onboarding instructions. The [SignPath GitHub connector](https://docs.signpath.io/trusted-build-systems/github) and [signing policy](https://docs.signpath.io/projects) must verify the build before issuing a signature.

- Link the exact repository `https://github.com/tbm0115/YouTube-Music-Mini-Player` to the GitHub.com trusted build system. Restrict origin to this repository, the Windows workflow and `main`. Require GitHub-hosted runners. If the SignPath GitHub App is requested, limit it to this repository.
- Ask the Foundation administrator to configure or approve the [artifact definitions](https://docs.signpath.io/artifact-configuration/examples) with slugs `player` and `installer`. Use [player.xml](player.xml) and [installer.xml](installer.xml). Each GitHub ZIP contains one exact executable. Both definitions require the same three-part package version for the product and file versions. The workflow sets Electron Builder's `shortVersionWindows` to match NSIS. Keep these restrictions in place if filenames change.
- Assign a project-specific CI user **Submitter** only. Require at least one manual approval by the human release approver. Disable self-approval. Restrict the signing policy to the two reviewed configurations. Confirm the issued certificate's publisher matches the name checked in [Verify-WindowsFile.ps1](Verify-WindowsFile.ps1) before the first signed run.
- Create a GitHub Actions environment named `signpath` restricted to deployments from the `main` branch. Add the following values in **Settings → Environments → signpath**. Keep tokens out of the project, issues and logs.

| Environment setting | Type | Value |
| --- | --- | --- |
| `SIGNPATH_ORGANIZATION_ID` | Variable | SignPath organization ID |
| `SIGNPATH_PROJECT_SLUG` | Variable | Assigned project slug |
| `SIGNPATH_SIGNING_POLICY_SLUG` | Variable | Foundation-approved release policy slug |
| `SIGNPATH_API_TOKEN` | Secret | Submitter-only CI token |

## First signed release

1. Choose a new version for the next release. Review the exact commit and run an unsigned build first.
2. Run the workflow manually on `main` with signing checked. Only the two signing jobs use the environment. They run on fresh GitHub-hosted machines without npm install or build scripts.
3. In SignPath, check the repository, commit, product, filename and version before approving **each** request. Each approval has a 30-minute workflow timeout. First sign the player. The workflow verifies that signature before building the installer. Then sign the final installer. If verification fails, stop and investigate the output.
4. Download the **signed-installer** artifact from the successful run. Verify the extracted setup EXE in Windows, check the SHA-256 value in the final job, and test installation and removal in a clean Windows environment. Verify the installed player signature too. The bundled third-party helpers and generated NSIS uninstaller are outside these two requests.
5. Publish only the verified setup EXE for the reviewed commit. Include the checksum and a [Code signing policy](../CODE_SIGNING.md) link. Do not replace previous unsigned assets or publish a block map generated before signing.
