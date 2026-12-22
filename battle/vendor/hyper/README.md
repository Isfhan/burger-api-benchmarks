# Hyper core (vendored)

Hyper is not published as an npm package: its CLI copies the source into your
project. This folder is that copy, unmodified, so every run measures a known
version. `hyper.lock.json` is the CLI's own lock file, with the version and a
sha256 for each file. Hyper can change the code without a new version number, so
the checksums, not the version, say exactly what was measured. License: MIT (see `LICENSE`).

To update, in an empty folder run `bunx @usehyper/cli@latest init minimal`, then
copy `src/hyper/core` and `hyper.lock.json` here.
