cmake_minimum_required(VERSION 3.13)
project(appmodules)

include(${REACT_ANDROID_DIR}/cmake-utils/ReactNative-application.cmake)

get_filename_component(REPO_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../../.." ABSOLUTE)
set(MATERIAL_FIELD "${REPO_DIR}/cpp/artwork/MaterialField.cpp")
target_sources(appmodules PRIVATE "${MATERIAL_FIELD}")
set_source_files_properties("${MATERIAL_FIELD}" PROPERTIES COMPILE_OPTIONS "-O2")
target_include_directories(appmodules PRIVATE "${REPO_DIR}/cpp/artwork")
target_link_libraries(appmodules jnigraphics)

option(CUDDLE_LAMP_NATIVE_AUDIO "Build the native audio engine" ON)
if(NOT CUDDLE_LAMP_NATIVE_AUDIO)
    # В сборке без звука используем обычную регистрацию компонентов React Native.
    set_source_files_properties(OnLoad.cpp PROPERTIES HEADER_FILE_ONLY TRUE)
    target_sources(appmodules PRIVATE "${REACT_ANDROID_DIR}/cmake-utils/default-app-setup/OnLoad.cpp")
    return()
endif()

set(RUST_LIBRARY "${REPO_DIR}/core/target/android/${ANDROID_ABI}/libsound_engine.a")
if(NOT EXISTS "${RUST_LIBRARY}")
    message(FATAL_ERROR "Нет библиотеки ядра для ${ANDROID_ABI}. Выполните npm run core:android из корня проекта или соберите тестовый плеер без звука с CUDDLE_LAMP_NATIVE_AUDIO=0.")
endif()
add_library(sound_engine STATIC IMPORTED)
set_target_properties(sound_engine PROPERTIES IMPORTED_LOCATION "${RUST_LIBRARY}")

target_sources(appmodules PRIVATE
    "${REPO_DIR}/cpp/SoundEngineControl.cpp"
    "${REPO_DIR}/cpp/SoundEngineModule.cpp")
target_include_directories(appmodules PRIVATE
    "${REPO_DIR}/cpp"
    "${REPO_DIR}/core/crates/sound-ffi/include")
target_link_libraries(appmodules sound_engine common_flags aaudio log dl m)
