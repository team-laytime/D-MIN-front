#!/bin/sh
# Usage: ORTOOLS_ROOT=/path/to/official/cpp/distribution sh engines/rust/build_native.sh
set -eu
: "${ORTOOLS_ROOT:?Set ORTOOLS_ROOT to the OR-Tools 9.15 C++ distribution}"
script_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
output_dir=${DMIN_NATIVE_OUTPUT:-"$script_dir/../../../output/rust-engine/native"}
mkdir -p "$output_dir"
case "$(uname -s)" in
  Darwin) suffix=dylib; flags=-dynamiclib ;;
  Linux) suffix=so; flags=-shared ;;
  *) echo "Supported native platforms: macOS, Linux" >&2; exit 1 ;;
esac
library_dir="$ORTOOLS_ROOT/lib"
if [ -n "${ORTOOLS_LIBRARY:-}" ]; then
  library_dir=$(dirname -- "$ORTOOLS_LIBRARY")
  protobuf_lib=''
  logging_lib=''
  for candidate in "$library_dir"/libprotobuf.*; do
    if [ -f "$candidate" ]; then protobuf_lib=$candidate; break; fi
  done
  for candidate in "$library_dir"/libabsl_raw_logging_internal.*; do
    if [ -f "$candidate" ]; then logging_lib=$candidate; break; fi
  done
  test -n "$protobuf_lib"
  test -n "$logging_lib"
  set -- "$ORTOOLS_LIBRARY" "$protobuf_lib" "$logging_lib"
else
  set -- -L"$library_dir" -lortools -lprotobuf -labsl_raw_logging_internal
fi
"${CXX:-c++}" -std=c++17 -O2 -fPIC -DOR_PROTO_DLL= "$flags" \
  -I"$ORTOOLS_ROOT/include" "$script_dir/native/bridge.cc" \
  "$@" -Wl,-rpath,"$library_dir" \
  -o "$output_dir/libdmin_cpsat.$suffix"
