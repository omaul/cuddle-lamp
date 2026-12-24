#!/bin/bash
set -euo pipefail

usage() {
    cat <<-EOF
Описание:
  Собирает ядро (крейт sound-ffi) в release под iOS-устройство, arm64-симулятор
  и Mac Catalyst (arm64) и упаковывает статические библиотеки с заголовком sound_engine.h
  в core/target/ios/SoundEngine.xcframework.

Параметры:
  -h  — показать эту справку (опционально)

Использование:
  npm run core:ios
  bash scripts/build-core-ios.sh
EOF
    exit 1
}

# Константы
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CORE_DIR="${REPO_DIR}/core"
HEADERS_DIR="${CORE_DIR}/crates/sound-ffi/include"
LIBRARY_NAME="libsound_engine.a"
DEVICE_TARGET="aarch64-apple-ios"
SIMULATOR_TARGET="aarch64-apple-ios-sim"
CATALYST_TARGET="aarch64-apple-ios-macabi"
OUTPUT_DIR="${CORE_DIR}/target/ios"
XCFRAMEWORK_PATH="${OUTPUT_DIR}/SoundEngine.xcframework"

while getopts "h" option; do
    case "${option}" in
    h) usage ;;
    *) usage ;;
    esac
done

for tool in cargo rustup xcodebuild; do
    if ! command -v "${tool}" >/dev/null 2>&1; then
        echo "Не найдена утилита ${tool}" >&2
        exit 1
    fi
done

INSTALLED_TARGETS="$(rustup target list --installed)"
for target in "${DEVICE_TARGET}" "${SIMULATOR_TARGET}" "${CATALYST_TARGET}"; do
    if ! grep -qx "${target}" <<<"${INSTALLED_TARGETS}"; then
        echo "Не установлен Rust-таргет ${target}, поставь его командой: rustup target add ${target}" >&2
        exit 1
    fi
done

echo "Собираем ядро под ${DEVICE_TARGET}, ${SIMULATOR_TARGET} и ${CATALYST_TARGET}"
cargo build \
    --manifest-path "${CORE_DIR}/Cargo.toml" \
    --package sound-ffi \
    --release \
    --locked \
    --target "${DEVICE_TARGET}" \
    --target "${SIMULATOR_TARGET}" \
    --target "${CATALYST_TARGET}"

mkdir -p "${OUTPUT_DIR}"
PACKAGING_DIR="$(mktemp -d "${OUTPUT_DIR}/.package.XXXXXX")"
PREVIOUS_FRAMEWORK="${PACKAGING_DIR}/previous.xcframework"

cleanup() {
    if [[ -d "${PREVIOUS_FRAMEWORK}" && ! -e "${XCFRAMEWORK_PATH}" ]]; then
        mv "${PREVIOUS_FRAMEWORK}" "${XCFRAMEWORK_PATH}" || return
    fi
    rm -rf "${PACKAGING_DIR}"
}
trap cleanup EXIT

echo "Упаковываем в ${XCFRAMEWORK_PATH#"${REPO_DIR}/"}"
xcodebuild -create-xcframework \
    -library "${CORE_DIR}/target/${DEVICE_TARGET}/release/${LIBRARY_NAME}" -headers "${HEADERS_DIR}" \
    -library "${CORE_DIR}/target/${SIMULATOR_TARGET}/release/${LIBRARY_NAME}" -headers "${HEADERS_DIR}" \
    -library "${CORE_DIR}/target/${CATALYST_TARGET}/release/${LIBRARY_NAME}" -headers "${HEADERS_DIR}" \
    -output "${PACKAGING_DIR}/SoundEngine.xcframework" >/dev/null

if [[ -e "${XCFRAMEWORK_PATH}" ]]; then
    mv "${XCFRAMEWORK_PATH}" "${PREVIOUS_FRAMEWORK}"
fi
mv "${PACKAGING_DIR}/SoundEngine.xcframework" "${XCFRAMEWORK_PATH}"

echo "Готово, $(du -sh "${XCFRAMEWORK_PATH}" | awk '{print $1}')"
