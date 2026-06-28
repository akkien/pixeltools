use jni::objects::{Global, JClass, JObject};
use jni::sys::jint;
use jni::{jni_sig, jni_str, EnvUnowned, JavaVM, Outcome};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

static JVM: Mutex<Option<JavaVM>> = Mutex::new(None);

struct TimerHandle {
    cancelled: Arc<AtomicBool>,
}

static ACTIVE_TIMER: Mutex<Option<TimerHandle>> = Mutex::new(None);

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_pixeltools_RustBridgeModule_startTimer<'local>(
    mut env: EnvUnowned<'local>,
    _class: JClass<'local>,
    seconds: jint,
    callback: JObject<'local>,
) {
    log::info!("[Rust] startTimer called with {} seconds", seconds);

    // with_env nâng EnvUnowned lên Env đầy đủ API; closure phải return Result
    let outcome = env.with_env(|real_env| -> jni::errors::Result<()> {
        let vm = real_env.get_java_vm()?;
        let global_callback: Global<JObject<'static>> = real_env.new_global_ref(&callback)?;

        *JVM.lock().unwrap() = Some(vm);

        let cancelled = Arc::new(AtomicBool::new(false));
        {
            let mut active = ACTIVE_TIMER.lock().unwrap();
            if let Some(old) = active.take() {
                old.cancelled.store(true, Ordering::Relaxed);
                log::info!("[Rust] Previous timer cancelled");
            }
            *active = Some(TimerHandle { cancelled: Arc::clone(&cancelled) });
        }

        let duration_secs = seconds as u64;

        thread::spawn(move || {
            log::info!("[Rust] Timer thread started, sleeping {}s", duration_secs);

            let deadline = Instant::now() + Duration::from_secs(duration_secs);
            while Instant::now() < deadline {
                if cancelled.load(Ordering::Relaxed) {
                    log::info!("[Rust] Timer was cancelled, exiting thread");
                    return;
                }
                thread::sleep(Duration::from_millis(100));
            }

            if cancelled.load(Ordering::Relaxed) {
                log::info!("[Rust] Timer was cancelled after sleep, exiting thread");
                return;
            }

            log::info!("[Rust] Timer finished, calling back into Kotlin");
            fire_callback(global_callback);

            let mut active = ACTIVE_TIMER.lock().unwrap();
            if let Some(handle) = active.as_ref() {
                if Arc::ptr_eq(&handle.cancelled, &cancelled) {
                    active.take();
                }
            }
        });

        Ok(())
    }).into_outcome();

    if let Outcome::Err(e) = outcome {
        log::error!("[Rust] startTimer JNI error: {:?}", e);
    }
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_pixeltools_RustBridgeModule_cancelTimer<'local>(
    _env: EnvUnowned<'local>,
    _class: JClass<'local>,
) {
    let mut active = ACTIVE_TIMER.lock().unwrap();
    if let Some(handle) = active.take() {
        handle.cancelled.store(true, Ordering::Relaxed);
        log::info!("[Rust] Timer cancelled via cancelTimer()");
    } else {
        log::info!("[Rust] cancelTimer() called but no active timer");
    }
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_pixeltools_RustBridgeModule_initLogger<'local>(
    _env: EnvUnowned<'local>,
    _class: JClass<'local>,
) {
    android_logger::init_once(
        android_logger::Config::default()
            .with_max_level(log::LevelFilter::Debug)
            .with_tag("RustTimeoutEngine"),
    );
    log::info!("[Rust] Logger initialized");
}

fn fire_callback(callback: Global<JObject<'static>>) {
    let jvm_guard = JVM.lock().unwrap();
    if let Some(vm) = jvm_guard.as_ref() {
        let result: jni::errors::Result<()> = vm.attach_current_thread(|env| {
            env.call_method(&*callback, jni_str!("onTimerFinished"), jni_sig!("()V"), &[])
                .map(|_| ())
        });
        if let Err(e) = result {
            log::error!("[Rust] Failed to call onTimerFinished: {:?}", e);
        }
    }
}
