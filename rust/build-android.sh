#!/bin/bash
set -e
cd "$(dirname "$0")/timeout_engine"

# Build cho 3 ABI phổ biến, output thẳng vào android/app/src/main/jniLibs
cargo ndk \
  -t arm64-v8a \
  -t armeabi-v7a \
  -t x86_64 \
  -o ../../android/app/src/main/jniLibs \
  build --release