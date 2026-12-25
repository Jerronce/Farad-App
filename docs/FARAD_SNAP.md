# Farad AI 2.2.3 Linux Snap

Publisher: Prae Autonomous Systems. Snap name: `farad-ai`, verified in the existing
authenticated publisher dashboard. Registration is separate from a published listing.
Website: https://farad.praetechnologies.online . Support: support@praetechnologies.online .

## Scope and safety

The strict `core24` snap packages the existing native Linux offline journey planner.
Its Store icon reuses the existing official square512px web icon at
`public/icons/Icon-512.png`; the original app logo is not edited or replaced.
The AMD64 job downloads the existing draft DEB by immutable asset ID927543499,
checks SHA256 `a43e41470f3a25918ad47b5a9b542070b8b19999b9ff4342447d65650d0f6d5c`
and copies its unchanged application bundle. The original DEB and AppImage remain intact.
ARM64 needs a separate native build: the same Dart entry point and locked dependencies,
using official Flutter3.38.7 framework commit `3b62efc2a3da49882f43c372e0bc53daef7295a6`.
No x64 binary is relabelled ARM64. Existing Android/Quest identities and keys are untouched.
Once the ARM64 native input was built and retained, packaging-only repairs reuse its
verified archive and per-file hashes. The script rejects reuse if native source has
changed. It does not download another SDK or rebuild native code for an icon/test change.

Accounts open on the existing website in an external browser. The Linux app does not
provide native Firebase login, driver dispatch, real bookings, fares, payments, road
navigation or Linux voice input. No new account, subscription, API credential or paid
service is needed for local planning. Existing cloud accounts and prices remain unchanged.

The GNOME extension supplies the standard desktop/display/GPU integration. Only network
access is added. No home, camera, microphone, location, network server, personal-files,
system-files or browser-support plug is requested. The launcher stores preferences in
the snap's private `$SNAP_USER_COMMON` directories with a restrictive umask. It does not
silently import another installation's local plans. Saved plans must contain public
places and can be cleared in the app.

## Build and inspect

Use the existing manual `farad-remediation.yml` workflow with scope `snap` on the approved
remediation branch. It runs only in this public repository on standard Ubuntu24.04 AMD64
and ARM64 runners, with bounded timeouts. The official Snapcraft action uses LXD and
Snapcraft8.x/stable. There are no Snap Store credentials or automatic publishing steps.

For a local native Ubuntu24.04 build, prepare `snap/local/bundle` from the verified
bundle, make `snap/launcher/farad-ai` executable, then run:

```sh
snapcraft --use-lxd --platform=amd64
# Run on an actual ARM64 host for the corresponding prepared ARM64 bundle:
snapcraft --use-lxd --platform=arm64
```

The generated `farad-ai_2.2.3_<architecture>.snap`, SHA256 checksum, full input provenance,
payload audit and real runtime-test receipts are retained in a new **GitHub draft**.
No production site or other product is deployed. Runtime failure is a failed release
gate even when a candidate is retained for diagnosis. `grade: stable` is Snapcraft
metadata, not evidence of Store approval or a passed test.

## Actual testing requirements

The workflow audits actual SquashFS metadata, architecture, unchanged bundle files,
official icon, desktop entry, permissions and credential patterns. It installs the local
package without a Store assertion using `snap install <file> --dangerous`; this accepts
an unpublished file and **does not disable strict confinement**. It never uses devmode,
classic confinement, AppArmor disablement or a local trust-root workaround.

Runtime tests require a genuinely enforcing host, verify the AppArmor label, deny a
dummy private-home read, and exercise the installed UI with actual keyboard input and
AT-SPI focus/text observations: plan creation,
explicit save, restart/persistence and confirmed clearing. Read the generated receipt
for what passed. A compile, extracted-binary launch or unconfined Flutter test is not a
strict-snap runtime pass. Website HTTPS availability and a visible account-entry button
are separate from completed interactive authentication. Native Linux authentication is
not implemented in the reused build; do not report it as tested successfully.

On a headless CI runner the test starts the normal systemd user manager and uses its
real session bus, so snapd can create its required tracking cgroups. X11 authentication
remains enabled; the test display's authority file is kept in the snap's own directory.
The unconfined test parent reads the actual child process's AppArmor label; the app is
not granted additional access to process metadata to make the test pass.
A standalone private D-Bus session is not an adequate replacement for a desktop login.
Snap's documented `${SNAP}` icon placeholder is checked after expansion, and snapd's
actual installed desktop entry is independently validated. Neither correction changes
the completed packages. The `snap-test` workflow scope reuses their exact recorded
asset bytes and hashes instead of rebuilding the application.

## Verified results for version2.2.3

The final square-icon packages were built in [run51579458892](https://github.com/Jerronce/Farad-App/actions/runs/51579458892)
and retained in the [existing unpublished review draft](https://github.com/Jerronce/Farad-App/releases/tag/untagged-4a52cd73388f4a14cd79).
Its historical test-harness failures remain visible; they were not production release passes.
The exact same final package bytes subsequently passed full strict-runtime validation:

- [AMD64 run51581095368](https://github.com/Jerronce/Farad-App/actions/runs/51581095368).
- [ARM64 run51581515427](https://github.com/Jerronce/Farad-App/actions/runs/51581515427).

Both verified actual strict AppArmor enforcement, denied access to the synthetic private-home
file, launched the installed app, accepted real keyboard input, interpreted a public-place
request, saved only after confirmation, restored the plan after a real process restart, and
cleared local plans after confirmation. Screenshots and architecture-specific input/audit/runtime
receipts are retained with the files. No native rebuild was needed for test harness repairs.

| Architecture | Bytes | SHA256 |
|---|---:|---|
| AMD64 | 13,004,800 | c89a113cee8a48c1d82c0c734aff5004f2e46f65303eef5124b6e44162ed1ae7 |
| ARM64 | 12,304,384 | c64599e4326ac8375db7da6199f81c096ec1c6483a0f0e27f14af6c895ebd43e |

The existing Windows Chrome account session also survived a website update and restored
the signed-in assistant. This is an existing web-session check, not a new OAuth sign-in
or completed interactive Snap-to-Linux-browser authentication. Native Linux login remains
unimplemented by design in the reused local planner. The public Store must not claim otherwise.

Store registration is verified, but no Snapcraft CLI upload credential was available and no
Store upload/public channel release occurred. The owner's publication approval is retained;
upload authorization and Store review remain separate requirements. No paid service or new
credential was activated.

## Before any Snap Store upload

1. Verify that `farad-ai` belongs to the intended publisher account in the existing
   Snapcraft dashboard. No ownership attestation has been accepted on the owner's behalf.
2. Review both architecture-specific runtime receipts. Address any failed strict-launch,
   persistence, portal or accessibility check, then perform a real desktop/browser sign-in
   test with an authorized sample account. Keep unsupported features out of the listing.
3. Review the accurate local-planner description, privacy/deletion policy, icon and
   screenshots from the actual app. Real transport remains unavailable.
4. The owner subsequently approved publication. That approval is retained, but successful
   technical checks, authenticated Store upload and Store review remain necessary. The
   build workflow only creates GitHub drafts and never releases to a public channel.
   Store review/acceptance is independent of a build.

After approval and publisher verification, an authorized owner can upload for review
without releasing to a public channel using `snapcraft upload <file>`. Review it in the
dashboard before choosing a channel; do not add `--release` prematurely. A draft GitHub
asset has no Snap Store signature/assertion until Store processing. Strict updates and
rollback follow snapd's revision model; do not delete the older DEB/AppImage or shared
Firebase identity as part of installation or rollback.

## Official references

- https://ubuntu.com/docs/snapcraft/8/how-to/integrations/craft-a-pre-built-app/
- https://ubuntu.com/docs/snapcraft/8/reference/extensions/gnome-extension/
- https://snapcraft.io/docs/architectures/
- https://snapcraft.io/docs/explanation/interfaces/all-about-interfaces/
- https://github.com/snapcore/action-build
- https://docs.github.com/en/actions/reference/runners/github-hosted-runners
