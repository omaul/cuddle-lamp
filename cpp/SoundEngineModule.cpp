#include "SoundEngineModule.h"
#include "SoundEngineControl.h"

#include <cmath>
#include <limits>
#include <stdexcept>
#include <utility>

namespace facebook::react {

namespace {

uint32_t readIdentifier(double value) {
    if (!(value >= 0 && value <= std::numeric_limits<uint32_t>::max()) || std::trunc(value) != value) {
        throw std::runtime_error("Некорректный номер сеанса или этапа");
    }
    return static_cast<uint32_t>(value);
}

} // namespace

SoundEngineModule::SoundEngineModule(std::shared_ptr<CallInvoker> invoker, std::function<void(bool)> prepareTransport)
    : NativeSoundEngineCxxSpec(std::move(invoker)), prepareTransport_(std::move(prepareTransport)) {}

std::string SoundEngineModule::readSnapshot(jsi::Runtime &) {
    return SoundEngineControl::shared().readSnapshot();
}

double SoundEngineModule::loadScene(jsi::Runtime &, const std::string &json, const std::string &knobsJson) {
    return SoundEngineControl::shared().loadScene(json, knobsJson);
}

double SoundEngineModule::startSession(jsi::Runtime &, const std::string &json) {
    if (prepareTransport_) {
        prepareTransport_(true);
    }
    return SoundEngineControl::shared().startSession(json);
}

double SoundEngineModule::extendStage(jsi::Runtime &, double id, double stage, double seconds) {
    return SoundEngineControl::shared().extendStage(readIdentifier(id), readIdentifier(stage), seconds);
}

double SoundEngineModule::nextStage(jsi::Runtime &, double id, double stage) {
    return SoundEngineControl::shared().nextStage(readIdentifier(id), readIdentifier(stage));
}

double SoundEngineModule::endSession(jsi::Runtime &, double id) {
    return SoundEngineControl::shared().endSession(readIdentifier(id));
}

double SoundEngineModule::setPlaying(jsi::Runtime &, bool playing) {
    if (prepareTransport_) {
        prepareTransport_(playing);
    }
    return SoundEngineControl::shared().setPlaying(playing);
}

double SoundEngineModule::setKnob(jsi::Runtime &, const std::string &sceneId, const std::string &id, double value) {
    return SoundEngineControl::shared().setKnob(sceneId, id, value);
}

double SoundEngineModule::resetKnobs(jsi::Runtime &, const std::string &sceneId) {
    return SoundEngineControl::shared().resetKnobs(sceneId);
}

double SoundEngineModule::setTimer(jsi::Runtime &, double seconds) {
    return SoundEngineControl::shared().setTimer(seconds);
}

double SoundEngineModule::extendTimer(jsi::Runtime &, double seconds) {
    return SoundEngineControl::shared().extendTimer(seconds);
}

void SoundEngineModule::setVolume(jsi::Runtime &, double volume) {
    SoundEngineControl::shared().setVolume(volume);
}

} // namespace facebook::react
