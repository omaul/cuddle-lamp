#!/bin/bash
set -euo pipefail

usage() {
    cat <<-EOF
Описание:
  Собирает релизное приложение для Mac (Apple Silicon) и упаковывает его в установщик
  ios/build/mac/CuddleLamp-<версия>.dmg. Перед запуском нужны npm run core:ios и pod install.

  CUDDLE_LAMP_NATIVE_AUDIO=0 собирает установщик без звука, только для проверки упаковки.
  MAC_SIGN_IDENTITY="Developer ID Application: ..." подписывает приложение для других людей.
  MAC_NOTARY_PROFILE=<профиль notarytool> дополнительно отправляет установщик на проверку в Apple.
  Без MAC_SIGN_IDENTITY подпись локальная: на чужом Mac система не даст открыть приложение обычным способом.

Параметры:
  -h  — показать эту справку (опционально)

Использование:
  npm run mac:dmg
  bash scripts/build-mac-dmg.sh
EOF
    exit 1
}

while getopts "h" option; do
    case "${option}" in
    *) usage ;;
    esac
done

# Константы
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IOS_DIR="${REPO_DIR}/ios"
OUTPUT_DIR="${IOS_DIR}/build/mac"
DERIVED_DATA="${OUTPUT_DIR}/DerivedData"
BUILD_LOG="${OUTPUT_DIR}/build.log"
APP_PATH="${DERIVED_DATA}/Build/Products/Release-maccatalyst/CuddleLamp.app"
CORE_FRAMEWORK="${REPO_DIR}/core/target/ios/SoundEngine.xcframework"
VOLUME_NAME="Cuddle Lamp"
SIGN_IDENTITY="${MAC_SIGN_IDENTITY:--}"
NOTARY_PROFILE="${MAC_NOTARY_PROFILE:-}"
SUFFIX=""

if [[ -n "${NOTARY_PROFILE}" && "${SIGN_IDENTITY}" == "-" ]]; then
    echo "Для проверки в Apple нужна подпись Developer ID, задайте MAC_SIGN_IDENTITY" >&2
    exit 1
fi

if [[ "${CUDDLE_LAMP_NATIVE_AUDIO:-1}" == "0" ]]; then
    SUFFIX="-без-звука"
elif ! compgen -G "${CORE_FRAMEWORK}/*-maccatalyst" >/dev/null; then
    echo "В SoundEngine.xcframework нет сборки под Mac, выполните npm run core:ios" >&2
    exit 1
fi

mkdir -p "${OUTPUT_DIR}"
echo "Собираем приложение, журнал в ${BUILD_LOG#"${REPO_DIR}/"}"
if ! xcodebuild \
    -workspace "${IOS_DIR}/CuddleLamp.xcworkspace" \
    -scheme CuddleLamp \
    -configuration Release \
    -destination 'generic/platform=macOS,variant=Mac Catalyst' \
    -derivedDataPath "${DERIVED_DATA}" \
    ARCHS=arm64 CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= \
    build >"${BUILD_LOG}" 2>&1; then
    grep -E "error:" "${BUILD_LOG}" | sort -u | head -20 >&2 || true
    echo "Сборка не удалась" >&2
    exit 1
fi

if [[ ! -s "${APP_PATH}/Contents/Resources/main.jsbundle" ]]; then
    echo "В приложении нет main.jsbundle, без Metro оно не запустится" >&2
    exit 1
fi

STAGING_DIR="$(mktemp -d "${OUTPUT_DIR}/.dmg.XXXXXX")"
trap 'rm -rf "${STAGING_DIR}"' EXIT
STAGED_APP="${STAGING_DIR}/${VOLUME_NAME}.app"
ditto "${APP_PATH}" "${STAGED_APP}"
ln -s /Applications "${STAGING_DIR}/Applications"
# mktemp закрывает папку от других пользователей, а она становится корнем образа.
chmod 755 "${STAGING_DIR}"

# Усиленная защита требует, чтобы приложение и фреймворки подписала одна команда. У локальной подписи
# команды нет, и с этой защитой приложение не запустится, поэтому включаем её только с сертификатом.
SIGN_OPTIONS=(--force --sign "${SIGN_IDENTITY}")
if [[ "${SIGN_IDENTITY}" != "-" ]]; then
    SIGN_OPTIONS+=(--options runtime --timestamp)
fi
for framework in "${STAGED_APP}"/Contents/Frameworks/*.framework; do
    codesign "${SIGN_OPTIONS[@]}" "${framework}"
done
codesign "${SIGN_OPTIONS[@]}" "${STAGED_APP}"
codesign --verify --deep --strict "${STAGED_APP}"

VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "${STAGED_APP}/Contents/Info.plist")"
DMG_PATH="${OUTPUT_DIR}/CuddleLamp-${VERSION}${SUFFIX}.dmg"
echo "Упаковываем установщик"
hdiutil create -volname "${VOLUME_NAME}" -srcfolder "${STAGING_DIR}" -format UDZO -ov -quiet "${DMG_PATH}"

if [[ -n "${NOTARY_PROFILE}" ]]; then
    codesign --force --timestamp --sign "${SIGN_IDENTITY}" "${DMG_PATH}"
    xcrun notarytool submit "${DMG_PATH}" --keychain-profile "${NOTARY_PROFILE}" --wait
    xcrun stapler staple "${DMG_PATH}"
fi

echo "Готово, ${DMG_PATH#"${REPO_DIR}/"} ($(du -h "${DMG_PATH}" | awk '{print $1}'))"
