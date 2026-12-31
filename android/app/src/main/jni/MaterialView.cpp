#include "MaterialField.h"

#include <android/bitmap.h>
#include <jni.h>
#include <utility>

using lamp::material::Field;

extern "C" JNIEXPORT jlong JNICALL
Java_com_cuddlelamp_MaterialView_nativeCreate(JNIEnv *, jobject) {
    return reinterpret_cast<jlong>(new Field());
}

extern "C" JNIEXPORT void JNICALL
Java_com_cuddlelamp_MaterialView_nativeDestroy(JNIEnv *, jobject, jlong handle) {
    delete reinterpret_cast<Field *>(handle);
}

extern "C" JNIEXPORT void JNICALL
Java_com_cuddlelamp_MaterialView_nativeConfigure(
    JNIEnv *env, jobject, jlong handle, jstring scene, jboolean playing, jboolean motion, jboolean preview,
    jfloat x, jfloat y, jfloat w, jfloat h, jfloat rms, jint strike, jint midi,
    jfloat beat, jfloat bpm, jfloat drive, jfloat cycle, jfloatArray steps) {
    auto &field = *reinterpret_cast<Field *>(handle);
    const char *name = env->GetStringUTFChars(scene, nullptr);
    if (!name) return;
    field.configure(name, playing, motion, preview, {x, y, w, h}, {rms, strike, midi, beat, bpm, drive});
    env->ReleaseStringUTFChars(scene, name);
    const int count = env->GetArrayLength(steps);
    if (count) {
        std::vector<lamp::material::Step> pattern;
        const auto data = env->GetFloatArrayElements(steps, nullptr);
        if (!data) return;
        for (int i = 0; i + 3 < count; i += 4) {
            pattern.push_back({data[i], data[i+1], data[i+2], data[i+3]});
        }
        env->ReleaseFloatArrayElements(steps, data, JNI_ABORT);
        field.setPattern(cycle, std::move(pattern));
    }
}

extern "C" JNIEXPORT jintArray JNICALL
Java_com_cuddlelamp_MaterialView_nativeSize(JNIEnv *env, jobject, jint width, jint height, jboolean thumbnail) {
    const auto size = lamp::material::rasterSize(width, height, thumbnail);
    const jint dimensions[] = {size.width, size.height};
    auto result = env->NewIntArray(2);
    if (result) env->SetIntArrayRegion(result, 0, 2, dimensions);
    return result;
}

extern "C" JNIEXPORT void JNICALL
Java_com_cuddlelamp_MaterialView_nativeTouch(JNIEnv *, jobject, jlong handle, jint id, jfloat x, jfloat y, jboolean down) {
    reinterpret_cast<Field *>(handle)->touch(id, x, y, down);
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_cuddlelamp_MaterialView_nativeDraw(JNIEnv *env, jobject, jlong handle, jobject bitmap, jfloat dt) {
    auto &field = *reinterpret_cast<Field *>(handle);
    AndroidBitmapInfo info{};
    void *pixels = nullptr;
    if (AndroidBitmap_getInfo(env, bitmap, &info) != ANDROID_BITMAP_RESULT_SUCCESS ||
        info.format != ANDROID_BITMAP_FORMAT_RGBA_8888 ||
        AndroidBitmap_lockPixels(env, bitmap, &pixels) != ANDROID_BITMAP_RESULT_SUCCESS) {
        return JNI_FALSE;
    }
    field.advance(dt);
    field.draw({int(info.width), int(info.height)}, static_cast<uint8_t *>(pixels), info.stride);
    AndroidBitmap_unlockPixels(env, bitmap);
    return field.moving();
}
