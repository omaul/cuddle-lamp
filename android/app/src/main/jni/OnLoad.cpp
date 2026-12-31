#include "SoundEngineModule.h"
#include "SoundEngineControl.h"

#include <DefaultComponentsRegistry.h>
#include <DefaultTurboModuleManagerDelegate.h>
#include <FBReactNativeSpec.h>
#include <aaudio/AAudio.h>
#include <autolinking.h>
#include <fbjni/fbjni.h>
#include REACT_NATIVE_APP_COMPONENT_DESCRIPTORS_HEADER

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <mutex>
#include <stdexcept>
#include <thread>

namespace facebook::react {
namespace {

JavaVM *javaVM = nullptr;
jclass audioService = nullptr;
jmethodID prepareTransportMethod = nullptr;

void prepareTransport(bool playing) {
    JNIEnv *env = nullptr;
    const auto status = javaVM->GetEnv(reinterpret_cast<void **>(&env), JNI_VERSION_1_6);
    const bool attached = status == JNI_EDETACHED &&
        javaVM->AttachCurrentThread(&env, nullptr) == JNI_OK;
    if ((status != JNI_OK && !attached) || !audioService || !prepareTransportMethod) {
        if (attached) {
            javaVM->DetachCurrentThread();
        }
        throw std::runtime_error("Системное управление звуком недоступно");
    }
    const bool granted = env->CallStaticBooleanMethod(audioService, prepareTransportMethod, static_cast<jboolean>(playing));
    const bool failed = env->ExceptionCheck();
    if (failed) {
        env->ExceptionClear();
    }
    if (attached) {
        javaVM->DetachCurrentThread();
    }
    if (failed || !granted) {
        throw std::runtime_error("Android не предоставил аудиофокус");
    }
}

// Как на iOS (SoundEngineModuleProvider.mm), чтобы громкость на платформах совпадала.
constexpr float kPlaybackOutputGain = 0.5f;
// Столько вывод работает в тишине после паузы или таймера, прежде чем остановиться.
constexpr auto kIdleStreamStop = std::chrono::seconds(10);

class AudioOutput {
public:
    void start() {
        routeMonitor_ = std::thread([this] { monitorRoute(); });
    }

    // Запускает вывод перед Play. До этого и на паузе команды обрабатывает поток монитора.
    bool startStream() {
        std::lock_guard lock(streamMutex_);
        lastAudible_ = Clock::now();
        if (running_) {
            return true;
        }
        if (!stream_ || AAudioStream_requestStart(stream_) != AAUDIO_OK) {
            needsRestart_ = true;
            return false;
        }
        running_ = true;
        return true;
    }

    ~AudioOutput() {
        stopped_ = true;
        if (routeMonitor_.joinable()) {
            routeMonitor_.join();
        }
        closeStream();
        if (engine_) {
            SoundEngineControl::shared().attach(nullptr);
            sound_engine_destroy(engine_);
        }
    }

private:
    using Clock = std::chrono::steady_clock;

    void openStream() {
        AAudioStreamBuilder *builder = nullptr;
        if (AAudio_createStreamBuilder(&builder) != AAUDIO_OK) {
            throw std::runtime_error("Не удалось создать аудиовывод");
        }
        AAudioStreamBuilder_setDirection(builder, AAUDIO_DIRECTION_OUTPUT);
        AAudioStreamBuilder_setFormat(builder, AAUDIO_FORMAT_PCM_FLOAT);
        AAudioStreamBuilder_setChannelCount(builder, 2);
        if (sampleRate_ > 0) {
            AAudioStreamBuilder_setSampleRate(builder, sampleRate_);
        }
        AAudioStreamBuilder_setDataCallback(builder, render, this);
        AAudioStreamBuilder_setErrorCallback(builder, handleStreamError, this);
        const auto result = AAudioStreamBuilder_openStream(builder, &stream_);
        AAudioStreamBuilder_delete(builder);
        if (result != AAUDIO_OK ||
            AAudioStream_getFormat(stream_) != AAUDIO_FORMAT_PCM_FLOAT ||
            AAudioStream_getChannelCount(stream_) != 2) {
            throw std::runtime_error("Не удалось открыть стереовывод");
        }
    }

    void closeStream() {
        if (stream_) {
            AAudioStream_close(stream_);
            stream_ = nullptr;
        }
        running_ = false;
    }

    void monitorRoute() {
        while (!stopped_) {
            if (needsRestart_.exchange(false)) {
                if (!restartStream()) {
                    std::this_thread::sleep_for(std::chrono::milliseconds(500));
                }
                continue;
            }
            const bool isRunning = serviceEngine();
            std::this_thread::sleep_for(std::chrono::milliseconds(isRunning ? 200 : 30));
        }
    }

    bool restartStream() {
        auto &control = SoundEngineControl::shared();
        control.setOutputAvailable(false);
        if (stream_) {
            try {
                control.setPlaying(false);
            } catch (...) {
                // Очередь может быть заполнена, пока аудиоустройство недоступно.
            }
        }
        std::lock_guard lock(streamMutex_);
        closeStream();
        const bool isInitialStart = !engine_;
        try {
            openStream();
            if (isInitialStart) {
                sampleRate_ = AAudioStream_getSampleRate(stream_);
                engine_ = sound_engine_create(static_cast<float>(sampleRate_));
            }
            if (!engine_ || AAudioStream_getSampleRate(stream_) != sampleRate_) {
                throw std::runtime_error("Не удалось восстановить аудиовывод");
            }
            if (isInitialStart) {
                control.attach(engine_);
            } else {
                control.setOutputAvailable(true);
            }
            return true;
        } catch (...) {
            closeStream();
            if (isInitialStart) {
                sound_engine_destroy(engine_);
                engine_ = nullptr;
                sampleRate_ = 0;
            }
            needsRestart_ = true;
            return false;
        }
    }

    // Работающий вывод держит аудиоустройство и тратит батарею, даже если отдаёт тишину.
    // Поэтому на паузе он останавливается, а команды обрабатывает этот поток. Отсчёт идёт
    // и от последнего запуска, чтобы не остановить вывод, пока Play ещё не дошёл до движка.
    // Возвращает, работает ли вывод.
    bool serviceEngine() {
        std::lock_guard lock(streamMutex_);
        if (!engine_) {
            return false;
        }
        const auto status = sound_engine_get_state(engine_).status;
        if (running_) {
            if (status == SOUND_ENGINE_STATUS_PLAYING || status == SOUND_ENGINE_STATUS_STOPPING) {
                lastAudible_ = Clock::now();
            } else if (Clock::now() - lastAudible_ >= kIdleStreamStop) {
                stopStream();
            }
            return running_;
        }
        if (status != SOUND_ENGINE_STATUS_STOPPING) {
            sound_engine_render(engine_, nullptr, nullptr, 0);
            return false;
        }
        // Затухание отсчитывается по сыгранным отсчётам, поэтому без вывода его доигрывают вхолостую.
        const auto frames = std::min(static_cast<int32_t>(idleLeft_.size()), sampleRate_ * 3 / 100);
        sound_engine_render(engine_, idleLeft_.data(), idleRight_.data(), frames);
        return false;
    }

    // Вызывается под streamMutex_. Движок переходит этому потоку, только когда колбэк точно остановлен.
    void stopStream() {
        if (AAudioStream_requestStop(stream_) != AAUDIO_OK) {
            needsRestart_ = true;
            return;
        }
        aaudio_stream_state_t state = AAudioStream_getState(stream_);
        for (int attempt = 0; attempt < 10 && state != AAUDIO_STREAM_STATE_STOPPED; ++attempt) {
            AAudioStream_waitForStateChange(stream_, state, &state, 100'000'000);
        }
        if (state == AAUDIO_STREAM_STATE_STOPPED) {
            running_ = false;
        } else {
            // Перезапуск закроет поток, а закрытие дожидается завершения колбэка.
            needsRestart_ = true;
        }
    }

    static void handleStreamError(AAudioStream *, void *context, aaudio_result_t) {
        static_cast<AudioOutput *>(context)->needsRestart_ = true;
    }

    static aaudio_data_callback_result_t render(AAudioStream *, void *context, void *audio, int32_t frames) {
        auto &output = *static_cast<AudioOutput *>(context);
        auto *samples = static_cast<float *>(audio);
        while (frames > 0) {
            const auto count = std::min(frames, static_cast<int32_t>(output.left_.size()));
            sound_engine_render(output.engine_, output.left_.data(), output.right_.data(), count);
            for (int32_t frame = 0; frame < count; ++frame) {
                *samples++ = output.left_[frame] * kPlaybackOutputGain;
                *samples++ = output.right_[frame] * kPlaybackOutputGain;
            }
            frames -= count;
        }
        return AAUDIO_CALLBACK_RESULT_CONTINUE;
    }

    std::mutex streamMutex_;
    AAudioStream *stream_ = nullptr;
    // Поток вывода запущен, и движком владеет аудиоколбэк. Под streamMutex_.
    bool running_ = false;
    Clock::time_point lastAudible_{};
    SoundEngine *engine_ = nullptr;
    int32_t sampleRate_ = 0;
    std::atomic_bool stopped_{false};
    std::atomic_bool needsRestart_{true};
    std::thread routeMonitor_;
    std::array<float, 256> left_{};
    std::array<float, 256> right_{};
    std::array<float, 1024> idleLeft_{};
    std::array<float, 1024> idleRight_{};
};

std::atomic<AudioOutput *> activeOutput{nullptr};

void startOutput() {
    auto *output = activeOutput.load();
    if (output && !output->startStream()) {
        throw std::runtime_error("Не удалось запустить аудиовывод");
    }
}

std::shared_ptr<TurboModule> getCxxModule(
    const std::string &name, const std::shared_ptr<CallInvoker> &invoker) {
    if (name == SoundEngineModule::kModuleName) {
        static const auto output = [] {
            // Управляющая сторона должна пережить уничтожение аудиовывода.
            SoundEngineControl::shared();
            auto instance = std::make_unique<AudioOutput>();
            try {
                instance->start();
            } catch (const std::runtime_error &) {
                return std::unique_ptr<AudioOutput>{};
            }
            activeOutput = instance.get();
            return instance;
        }();
        (void)output;
        return std::make_shared<SoundEngineModule>(invoker, [](bool playing) {
            prepareTransport(playing);
            if (playing) {
                startOutput();
            }
        });
    }
    return autolinking_cxxModuleProvider(name, invoker);
}

std::shared_ptr<TurboModule> getJavaModule(const std::string &name, const JavaTurboModule::InitParams &params) {
    if (auto module = FBReactNativeSpec_ModuleProvider(name, params)) {
        return module;
    }
    return autolinking_ModuleProvider(name, params);
}

} // namespace
} // namespace facebook::react

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM *vm, void *) {
  return facebook::jni::initialize(vm, [vm] {
        using namespace facebook::react;
        javaVM = vm;
        auto *env = facebook::jni::Environment::current();
        auto service = env->FindClass("com/cuddlelamp/PlaybackService");
        audioService = static_cast<jclass>(env->NewGlobalRef(service));
        env->DeleteLocalRef(service);
        prepareTransportMethod = env->GetStaticMethodID(audioService, "prepareTransport", "(Z)Z");
        DefaultTurboModuleManagerDelegate::cxxModuleProvider = getCxxModule;
        DefaultTurboModuleManagerDelegate::javaModuleProvider = getJavaModule;
        DefaultComponentsRegistry::registerComponentDescriptorsFromEntryPoint = [](const auto &registry) {
            REACT_NATIVE_APP_COMPONENT_REGISTRATION(registry);
            autolinking_registerProviders(registry);
        };
    });
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_cuddlelamp_PlaybackService_setNativePlaying(JNIEnv *, jclass, jboolean playing) {
    try {
        // Play из уведомления и после возврата аудиофокуса идёт мимо prepareTransport.
        if (playing) {
            facebook::react::startOutput();
        }
        facebook::react::SoundEngineControl::shared().setPlaying(playing);
        return JNI_TRUE;
    } catch (...) {
        return JNI_FALSE;
    }
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_cuddlelamp_PlaybackService_readNativeSnapshot(JNIEnv *, jclass) {
    try {
        const auto snapshot = facebook::react::SoundEngineControl::shared().readSnapshot();
        // JSON передаётся как UTF-8, включая идентификаторы сцен.
        return facebook::jni::make_jstring(snapshot).release();
    } catch (...) {
        return nullptr;
    }
}
