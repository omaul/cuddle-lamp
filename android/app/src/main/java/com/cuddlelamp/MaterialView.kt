package com.cuddlelamp

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.view.MotionEvent
import android.view.View
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.viewmanagers.LampMaterialViewManagerDelegate
import com.facebook.react.viewmanagers.LampMaterialViewManagerInterface

internal class MaterialPackage : ReactPackage {
    override fun createViewManagers(reactContext: ReactApplicationContext) = listOf(MaterialManager())
}

internal class MaterialManager : SimpleViewManager<MaterialView>(), LampMaterialViewManagerInterface<MaterialView> {
    private val delegate = LampMaterialViewManagerDelegate(this)
    override fun getDelegate(): ViewManagerDelegate<MaterialView> = delegate
    override fun getName() = "LampMaterialView"
    override fun createViewInstance(context: ThemedReactContext) = MaterialView(context)
    @ReactProp(name = "scene")
    override fun setScene(view: MaterialView, value: String?) { view.scene = value.orEmpty() }
    @ReactProp(name = "playing")
    override fun setPlaying(view: MaterialView, value: Boolean) { view.playing = value }
    @ReactProp(name = "motionAllowed")
    override fun setMotionAllowed(view: MaterialView, value: Boolean) { view.motionAllowed = value }
    @ReactProp(name = "preview")
    override fun setPreview(view: MaterialView, value: Boolean) { view.preview = value }
    @ReactProp(name = "area")
    override fun setArea(view: MaterialView, value: ReadableMap?) { view.area = value }
    @ReactProp(name = "signal")
    override fun setSignal(view: MaterialView, value: ReadableMap?) { view.signal = value }
    @ReactProp(name = "cycleBeats")
    override fun setCycleBeats(view: MaterialView, value: Float) { view.cycleBeats = value }
    @ReactProp(name = "steps")
    override fun setSteps(view: MaterialView, value: ReadableArray?) {
        val keys = arrayOf("at", "body", "click", "accent")
        view.steps = if (value == null) floatArrayOf() else FloatArray(value.size() * keys.size) {
            value.getMap(it / keys.size)?.getDouble(keys[it % keys.size])?.toFloat() ?: 0f
        }
    }

    override fun onAfterUpdateTransaction(view: MaterialView) {
        super.onAfterUpdateTransaction(view)
        view.applyProps()
    }
}

internal class MaterialView(context: ThemedReactContext) : View(context) {
    var scene = ""
    var playing = false
    var motionAllowed = false
    var preview = false
    var area: ReadableMap? = null
        set(value) {
            if ((field == null) != (value == null)) bitmap = null
            field = value
        }
    var signal: ReadableMap? = null
    var cycleBeats = 0f
    var steps = floatArrayOf()

    private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val bounds = Rect()
    private var bitmap: Bitmap? = null
    private var handle = 0L
    private var lastFrame = 0L

    private external fun nativeCreate(): Long
    private external fun nativeDestroy(handle: Long)
    private external fun nativeConfigure(
        handle: Long, scene: String, playing: Boolean, motionAllowed: Boolean, preview: Boolean,
        x: Float, y: Float, width: Float, height: Float, rms: Float, strike: Int, midi: Int,
        beat: Float, bpm: Float, drive: Float, cycleBeats: Float, steps: FloatArray,
    )
    private external fun nativeSize(width: Int, height: Int, thumbnail: Boolean): IntArray
    private external fun nativeTouch(handle: Long, id: Int, x: Float, y: Float, down: Boolean)
    private external fun nativeDraw(handle: Long, bitmap: Bitmap, dt: Float): Boolean

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        handle = nativeCreate()
        applyProps()
    }

    override fun onDetachedFromWindow() {
        nativeDestroy(handle)
        handle = 0
        lastFrame = 0
        bitmap = null
        super.onDetachedFromWindow()
    }

    private fun ReadableMap?.number(key: String) = this?.getDouble(key)?.toFloat() ?: 0f

    fun applyProps() {
        if (handle == 0L) return
        nativeConfigure(
            handle, scene, playing, motionAllowed, preview,
            area.number("x"), area.number("y"), area.number("width"), area.number("height"),
            signal.number("rms"), signal?.getInt("strike") ?: 0, signal?.getInt("midi") ?: 0,
            signal.number("beat"), signal.number("bpm"), signal.number("drive"), cycleBeats, steps,
        )
        if (lastFrame == 0L || !playing) invalidate()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (handle == 0L || !motionAllowed || area == null || width == 0 || height == 0) return false
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> mark(event, event.actionIndex, true)
            MotionEvent.ACTION_MOVE -> for (i in 0 until event.pointerCount) mark(event, i, true)
            MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> mark(event, event.actionIndex, false)
            MotionEvent.ACTION_CANCEL -> for (i in 0 until event.pointerCount) mark(event, i, false)
        }
        if (lastFrame == 0L) invalidate()
        return true
    }

    private fun mark(event: MotionEvent, index: Int, down: Boolean) {
        nativeTouch(handle, event.getPointerId(index), event.getX(index) / width, event.getY(index) / height, down)
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        bounds.set(0, 0, w, h)
        bitmap = null
    }

    override fun onDraw(canvas: Canvas) {
        if (handle == 0L || width == 0 || height == 0) return
        val image = bitmap ?: run {
            val (w, h) = nativeSize(width, height, area == null)
            Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).also { bitmap = it }
        }
        val now = System.nanoTime()
        val dt = if (lastFrame == 0L) 0f else (now - lastFrame) / 1e9f
        val moving = nativeDraw(handle, image, dt)
        canvas.drawBitmap(image, null, bounds, paint)
        lastFrame = if (moving) now else 0
        if (moving) postInvalidateDelayed(25L)
    }
}
