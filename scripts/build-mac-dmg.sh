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
PRODUCTS_DIR="${DERIVED_DATA}/Build/Products/Release-maccatalyst"
APP_PATH="${PRODUCTS_DIR}/CuddleLamp.app"
PODS_DIR="${IOS_DIR}/Pods"
REACT_NATIVE_DIR="${REPO_DIR}/node_modules/react-native"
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

# Ставит готовые фреймворки React Native нужной конфигурации. Шагов сборки, которые делают это сами,
# в проекте Pods может не быть, а релизное приложение с отладочным React падает сразу после запуска.
use_react_native() {
    local configuration="$1"
    local flavor core_version dependencies_version hermes_version
    flavor="$(tr '[:upper:]' '[:lower:]' <<<"${configuration}")"
    core_version="$(archive_version ReactNativeCore-artifacts reactnative-core "${flavor}")"
    dependencies_version="$(archive_version ReactNativeDependencies-artifacts reactnative-dependencies "${flavor}")"
    hermes_version="$(archive_version hermes-engine-artifacts hermes-ios "${flavor}")"
    (
        cd "${PODS_DIR}"
        # Метки могут врать после pod install, без них Debug не ставится. Значение не совпадает ни с одной конфигурацией.
        for pod in React-Core-prebuilt ReactNativeDependencies hermes-engine; do
            printf 'unknown' >"${pod}/.last_build_configuration"
        done
        node "${REACT_NATIVE_DIR}/scripts/replace-rncore-version.js" \
            -c "${configuration}" -r "${core_version}" -p "${PODS_DIR}"
        node "${REACT_NATIVE_DIR}/third-party-podspecs/replace_dependencies_version.js" \
            -c "${configuration}" -r "${dependencies_version}" -p "${PODS_DIR}"
        node "${REACT_NATIVE_DIR}/sdks/hermes-engine/utils/replace_hermes_version.js" \
            -c "${configuration}" -r "${hermes_version}" -p "${PODS_DIR}"
    ) >>"${BUILD_LOG}" 2>&1
}

archive_version() {
    local directory="$1" prefix="$2" flavor="$3"
    local archive
    archive="$(compgen -G "${PODS_DIR}/${directory}/${prefix}-*-${flavor}.tar.gz" | head -1 || true)"
    if [[ -z "${archive}" ]]; then
        echo "Нет архива ${prefix} (${flavor}) в ios/Pods/${directory}, выполните pod install в ios/" >&2
        exit 1
    fi
    archive="${archive##*/"${prefix}"-}"
    echo "${archive%-"${flavor}".tar.gz}"
}

binary_uuid() {
    dwarfdump --uuid --arch arm64 "$1" | awk '{print $2}'
}

STAGING_DIR=""
cleanup() {
    local status=$?
    if [[ -n "${STAGING_DIR}" ]]; then
        rm -rf "${STAGING_DIR}"
    fi
    if ! use_react_native Debug; then
        echo "Не удалось вернуть отладочные фреймворки, подробности в ${BUILD_LOG#"${REPO_DIR}/"}" >&2
        status=1
    fi
    exit "${status}"
}

mkdir -p "${OUTPUT_DIR}"
: >"${BUILD_LOG}"
trap cleanup EXIT
echo "Ставим релизные фреймворки React Native"
use_react_native Release
rm -rf "${APP_PATH}" "${PRODUCTS_DIR}/XCFrameworkIntermediates"

echo "Собираем приложение, журнал в ${BUILD_LOG#"${REPO_DIR}/"}"
if ! xcodebuild \
    -workspace "${IOS_DIR}/CuddleLamp.xcworkspace" \
    -scheme CuddleLamp \
    -configuration Release \
    -destination 'generic/platform=macOS,variant=Mac Catalyst' \
    -derivedDataPath "${DERIVED_DATA}" \
    ARCHS=arm64 CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= \
    build >>"${BUILD_LOG}" 2>&1; then
    grep -E "error:" "${BUILD_LOG}" | sort -u | head -20 >&2 || true
    echo "Сборка не удалась" >&2
    exit 1
fi

if [[ ! -s "${APP_PATH}/Contents/Resources/main.jsbundle" ]]; then
    echo "В приложении нет main.jsbundle, без Metro оно не запустится" >&2
    exit 1
fi

RELEASE_REACT="$(compgen -G "${PODS_DIR}/React-Core-prebuilt/React.xcframework/*-maccatalyst/React.framework/React")"
if [[ "$(binary_uuid "${APP_PATH}/Contents/Frameworks/React.framework/React")" != "$(binary_uuid "${RELEASE_REACT}")" ]]; then
    echo "В приложение попал не релизный React, такое приложение упадёт при запуске" >&2
    exit 1
fi

STAGING_DIR="$(mktemp -d "${OUTPUT_DIR}/.dmg.XXXXXX")"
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
