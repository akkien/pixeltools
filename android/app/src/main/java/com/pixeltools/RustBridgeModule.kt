package com.pixeltools

import android.provider.Settings
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule

class RustBridgeModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        init {
            System.loadLibrary("timeout_engine")
        }
    }

    override fun getName() = "RustBridge"

    private external fun startTimer(seconds: Int, callback: TimerCallback)
    private external fun cancelTimer()
    private external fun initLogger()

    init {
        initLogger()
    }

    interface TimerCallback {
        fun onTimerFinished()
    }

    @ReactMethod
    fun setInitialTimeout(seconds: Int, promise: Promise) {
        try {
            if (!Settings.System.canWrite(reactApplicationContext)) {
                promise.reject("NO_PERMISSION", "Not allowed WRITE_SETTINGS")
                return
            }
            Settings.System.putInt(
                reactApplicationContext.contentResolver,
                Settings.System.SCREEN_OFF_TIMEOUT,
                seconds * 1000
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun startCountdown(countdownSeconds: Int, targetTimeoutSeconds: Int, promise: Promise) {
        try {
            startTimer(countdownSeconds, object : TimerCallback {
                override fun onTimerFinished() {
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        applyTimeout(targetTimeoutSeconds)
                        emitEvent("onTimeoutChanged", targetTimeoutSeconds)
                    }
                }
            })
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("START_TIMER_ERROR", e.message)
        }
    }

    @ReactMethod
    fun stopCountdown(promise: Promise) {
        try {
            cancelTimer()
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("CANCEL_TIMER_ERROR", e.message)
        }
    }

    @ReactMethod
    fun getSystemTimeout(promise: Promise) {
        val ms = Settings.System.getInt(
            reactApplicationContext.contentResolver,
            Settings.System.SCREEN_OFF_TIMEOUT,
            30000
        )
        promise.resolve(ms / 1000)
    }

    @ReactMethod
    fun checkWriteSettingsPermission(promise: Promise) {
        promise.resolve(Settings.System.canWrite(reactApplicationContext))
    }

    @ReactMethod
    fun openWriteSettingsScreen() {
        val intent = android.content.Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS)
        intent.data = android.net.Uri.parse("package:${reactApplicationContext.packageName}")
        intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        reactApplicationContext.startActivity(intent)
    }

    private fun applyTimeout(seconds: Int) {
        try {
            Settings.System.putInt(
                reactApplicationContext.contentResolver,
                Settings.System.SCREEN_OFF_TIMEOUT,
                seconds * 1000
            )
        } catch (e: SecurityException) {
            // Không có quyền — bỏ qua, UI sẽ hiện lỗi qua event riêng nếu cần
        }
    }

    private fun emitEvent(eventName: String, timeoutSeconds: Int) {
        val params = Arguments.createMap().apply {
            putInt("timeoutSeconds", timeoutSeconds)
        }
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    @ReactMethod
    fun addListener(eventName: String) {}
    @ReactMethod
    fun removeListeners(count: Int) {}
}
