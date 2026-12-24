#!/bin/bash
set -euo pipefail

usage() {
    cat <<-EOF
Описание:
  Приводит готовые фреймворки React Native для Mac Catalyst к структуре, которую принимает codesign.
  В архивах React Native 0.87.1 вместо символических ссылок лежат копии файлов.
  Меняет только копии в каталоге сборки. Для iOS ничего не делает.

Параметры:
  -h  — показать эту справку (опционально)

Использование:
  Вызывается фазой сборки Xcode, которую добавляет ios/Podfile.
EOF
    exit 1
}

while getopts "h" option; do
    case "${option}" in
    *) usage ;;
    esac
done

if [[ "${IS_MACCATALYST:-NO}" != "YES" ]]; then
    exit 0
fi

fix_framework() {
    local framework="$1"
    local name version item base
    name="$(basename "${framework}" .framework)"
    version="${framework}/Versions/A"

    if [[ ! -d "${version}" || -L "${framework}/${name}" ]]; then
        return
    fi

    echo "Исправляем структуру ${name}.framework"
    rm -rf "${framework}/Versions/Current"
    ln -s A "${framework}/Versions/Current"
    mkdir -p "${version}/Resources"

    for item in "${framework}"/*; do
        base="$(basename "${item}")"
        case "${base}" in
        Versions) continue ;;
        "${name}" | Resources) rm -rf "${item}" ;;
        Headers | Modules)
            rm -rf "${version:?}/${base}"
            mv "${item}" "${version}/${base}"
            ;;
        *)
            rm -rf "${version:?}/Resources/${base}"
            mv "${item}" "${version}/Resources/${base}"
            continue
            ;;
        esac
        ln -s "Versions/Current/${base}" "${framework}/${base}"
    done
}

fix_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/React-Core-prebuilt/React.framework"
fix_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/ReactNativeDependencies/ReactNativeDependencies.framework"
