#!/bin/sh
# Keeps all generated artifacts in the workspace's top-level output directory.
set -eu
script_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
export CARGO_TARGET_DIR="$script_dir/../../../output/rust-engine/target"
exec cargo run --release --manifest-path "$script_dir/Cargo.toml" -- "$@"
