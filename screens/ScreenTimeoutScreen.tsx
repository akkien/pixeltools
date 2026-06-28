import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft } from 'lucide-react-native';
import {
  View,
  Text,
  Switch,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  AppState,
  PanResponder,
} from 'react-native';
import {
  setInitialTimeout,
  startCountdown,
  stopCountdown,
  getSystemTimeout,
  checkWriteSettingsPermission,
  openWriteSettingsScreen,
  rustBridgeEvents,
} from '../NativeRustBridge';

const TIMEOUT_OPTIONS = [
  { label: '15 seconds', value: 15 },
  { label: '30 seconds', value: 30 },
  { label: '1 minute', value: 60 },
  { label: '2 minutes', value: 120 },
  { label: '5 minutes', value: 300 },
  { label: '10 minutes', value: 600 },
  { label: '30 minutes', value: 1800 },
];

const COUNTDOWN_OPTIONS = [
  { label: '30 seconds', value: 30 },
  { label: '15 minutes', value: 900 },
  { label: '30 minutes', value: 1800 },
  { label: '1 hour', value: 3600 },
  { label: '1h 30m', value: 5400 },
  { label: '2 hours', value: 7200 },
];

type ActivePanel = 'timeout' | 'countdown' | 'targetTimeout';

function labelFor(options: { label: string; value: number }[], value: number): string {
  return options.find(o => o.value === value)?.label ?? `${value}s`;
}

function formatTime(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

type Props = { onBack: () => void };

export default function ScreenTimeoutScreen({ onBack }: Props) {
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        g.dx > 15 && Math.abs(g.dy) < 80,
      onPanResponderRelease: (_, g) => {
        if (g.dx > 80 && Math.abs(g.dy) < 120) onBack();
      },
    }),
  ).current;

  const [hasPermission, setHasPermission] = useState(false);
  const [autoSet, setAutoSet] = useState(false);
  const [activePanel, setActivePanel] = useState<ActivePanel>('timeout');
  const [initialTimeoutVal, setInitialTimeoutVal] = useState(30);
  const [countdownTime, setCountdownTime] = useState(1800);
  const [targetTimeoutVal, setTargetTimeoutVal] = useState(15);
  const [isRunning, setIsRunning] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    checkWriteSettingsPermission().then(setHasPermission);
    getSystemTimeout().then(secs => {
      const closest = TIMEOUT_OPTIONS.reduce((prev, curr) =>
        Math.abs(curr.value - secs) < Math.abs(prev.value - secs) ? curr : prev,
      );
      setInitialTimeoutVal(closest.value);
    });

    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        checkWriteSettingsPermission().then(setHasPermission);
      }
    });

    const eventSub = rustBridgeEvents.addListener('onTimeoutChanged', () => {
      setIsRunning(false);
      setRemaining(null);
    });

    return () => {
      appStateSub.remove();
      eventSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!isRunning || remaining === null || remaining <= 0) return;
    const timer = setTimeout(
      () => setRemaining(r => (r !== null ? r - 1 : null)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [isRunning, remaining]);

  const handleApply = async () => {
    if (isRunning) {
      await stopCountdown();
      setIsRunning(false);
      setRemaining(null);
    }
    await setInitialTimeout(initialTimeoutVal);
    if (autoSet) {
      await startCountdown(countdownTime, targetTimeoutVal);
      setIsRunning(true);
      setRemaining(countdownTime);
    }
    setApplied(true);
    setTimeout(() => setApplied(false), 1000);
  };

  const handleStop = async () => {
    await stopCountdown();
    setIsRunning(false);
    setRemaining(null);
  };

  const handleAutoSetToggle = (val: boolean) => {
    setAutoSet(val);
    if (!val && activePanel !== 'timeout') {
      setActivePanel('timeout');
    }
  };

  const renderRightPanel = () => {
    const isCountdown = activePanel === 'countdown';
    const options = isCountdown ? COUNTDOWN_OPTIONS : TIMEOUT_OPTIONS;
    const currentVal = isCountdown
      ? countdownTime
      : activePanel === 'timeout'
      ? initialTimeoutVal
      : targetTimeoutVal;
    const setVal = isCountdown
      ? setCountdownTime
      : activePanel === 'timeout'
      ? setInitialTimeoutVal
      : setTargetTimeoutVal;

    return options.map(opt => {
      const selected = currentVal === opt.value;
      return (
        <TouchableOpacity
          key={opt.value}
          style={[styles.optionCard, selected && styles.optionCardSelected]}
          onPress={() => setVal(opt.value)}
          activeOpacity={0.7}
        >
          <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
            {opt.label}
          </Text>
          {selected && <Text style={styles.checkmark}>✓</Text>}
        </TouchableOpacity>
      );
    });
  };

  const summaryText = () => {
    const initial = labelFor(TIMEOUT_OPTIONS, initialTimeoutVal);
    if (!autoSet) return `Will set screen timeout → ${initial}`;
    const countdown = labelFor(COUNTDOWN_OPTIONS, countdownTime);
    const target = labelFor(TIMEOUT_OPTIONS, targetTimeoutVal);
    return `${initial} timeout, switch to ${target} after ${countdown}`;
  };

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <ChevronLeft size={30} color="#fff" strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={styles.headerTextGroup}>
          <Text style={styles.headerTitle}>Screen Timeout</Text>
          <Text style={styles.headerSubtitle}>For Goldfish Brain</Text>
        </View>
        <View style={styles.backBtnPlaceholder} />
      </View>

      {/* Main */}
      {hasPermission ? (
        <View style={styles.mainSection}>
          <View style={styles.leftCol}>
            <TouchableOpacity
              style={[styles.leftItem, activePanel === 'timeout' && styles.leftItemActive]}
              onPress={() => setActivePanel('timeout')}
              activeOpacity={0.7}
            >
              <Text style={[styles.leftItemLabel, activePanel === 'timeout' && styles.leftItemLabelActive]}>
                Timeout
              </Text>
              <Text style={[styles.leftItemValue, activePanel === 'timeout' && styles.leftItemValueActive]}>
                {labelFor(TIMEOUT_OPTIONS, initialTimeoutVal)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.switchRow}
              onPress={() => handleAutoSetToggle(!autoSet)}
              activeOpacity={0.7}
            >
              <Text style={styles.switchLabel}>{'Auto set\ntimeout?'}</Text>
              <Switch
                value={autoSet}
                onValueChange={handleAutoSetToggle}
                trackColor={{ false: '#d1d5db', true: '#93c5fd' }}
                thumbColor={autoSet ? '#2563eb' : '#fff'}
                pointerEvents="none"
              />
            </TouchableOpacity>

            {autoSet && (
              <>
                <TouchableOpacity
                  style={[styles.leftItem, activePanel === 'countdown' && styles.leftItemActive]}
                  onPress={() => setActivePanel('countdown')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.leftItemLabel, activePanel === 'countdown' && styles.leftItemLabelActive]}>
                    Countdown
                  </Text>
                  <Text style={[styles.leftItemValue, activePanel === 'countdown' && styles.leftItemValueActive]}>
                    {labelFor(COUNTDOWN_OPTIONS, countdownTime)}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.leftItem, activePanel === 'targetTimeout' && styles.leftItemActive]}
                  onPress={() => setActivePanel('targetTimeout')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.leftItemLabel, activePanel === 'targetTimeout' && styles.leftItemLabelActive]}>
                    After countdown
                  </Text>
                  <Text style={[styles.leftItemValue, activePanel === 'targetTimeout' && styles.leftItemValueActive]}>
                    {labelFor(TIMEOUT_OPTIONS, targetTimeoutVal)}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <ScrollView style={styles.rightCol} contentContainerStyle={styles.rightColContent}>
            {renderRightPanel()}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.permissionSection}>
          <Text style={styles.permissionIcon}>🔒</Text>
          <Text style={styles.permissionTitle}>Permission Required</Text>
          <Text style={styles.permissionDesc}>
            This app needs the{' '}
            <Text style={styles.permissionBold}>Modify System Settings</Text>{' '}
            permission to control your screen timeout.
          </Text>
          <TouchableOpacity
            style={styles.permissionBtn}
            onPress={openWriteSettingsScreen}
            activeOpacity={0.8}
          >
            <Text style={styles.permissionBtnText}>Grant Permission</Text>
          </TouchableOpacity>
          <Text style={styles.permissionHint}>
            {"You'll be taken to Settings → Modify system settings.\nToggle on the switch for this app, then come back."}
          </Text>
        </View>
      )}

      {/* Footer */}
      {hasPermission && (
        <View style={styles.footer}>
          {isRunning && remaining !== null ? (
            <View style={styles.countdownStrip}>
              <Text style={styles.countdownLabel}>Countdown running</Text>
              <Text style={styles.countdownValue}>{formatTime(remaining)}</Text>
            </View>
          ) : (
            <View style={styles.summaryStrip}>
              <Text style={styles.summaryText}>{summaryText()}</Text>
            </View>
          )}
          <View style={styles.footerButtons}>
            {isRunning && (
              <TouchableOpacity style={styles.stopBtn} onPress={handleStop} activeOpacity={0.8}>
                <Text style={styles.stopBtnText}>✕  Stop</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.applyBtn, applied && styles.applyBtnApplied]}
              onPress={handleApply}
              activeOpacity={0.8}
              disabled={applied}
            >
              <Text style={styles.applyBtnText}>
                {applied ? '✓  Applied' : 'Apply'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },

  header: {
    backgroundColor: '#2563eb',
    paddingTop: 52,
    paddingBottom: 18,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: { color: '#fff', fontSize: 20, lineHeight: 22 },
  backBtnPlaceholder: { width: 36 },
  headerTextGroup: { flex: 1, alignItems: 'center' },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    letterSpacing: 0.5,
  },

  permissionSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#fff',
  },
  permissionIcon: { fontSize: 56, marginBottom: 20 },
  permissionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
    textAlign: 'center',
  },
  permissionDesc: {
    fontSize: 15,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  permissionBold: { fontWeight: '700', color: '#374151' },
  permissionBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 40,
    marginBottom: 20,
  },
  permissionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  permissionHint: {
    fontSize: 13,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 20,
  },

  mainSection: { flex: 1, flexDirection: 'row' },

  leftCol: {
    width: '40%',
    backgroundColor: '#fff',
    borderRightWidth: 1,
    borderRightColor: '#e5e7eb',
  },
  leftItem: {
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  leftItemActive: {
    backgroundColor: '#eff6ff',
    borderLeftWidth: 3,
    borderLeftColor: '#2563eb',
    paddingLeft: 11,
  },
  leftItemLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 3,
  },
  leftItemLabelActive: { color: '#2563eb' },
  leftItemValue: { fontSize: 14, color: '#111827', fontWeight: '500' },
  leftItemValueActive: { color: '#1d4ed8' },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    flex: 1,
    lineHeight: 19,
  },

  rightCol: { flex: 1, backgroundColor: '#f9fafb' },
  rightColContent: { padding: 10, gap: 6 },

  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
  },
  optionCardSelected: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  optionLabel: { fontSize: 14, color: '#374151', fontWeight: '500' },
  optionLabelSelected: { color: '#1d4ed8', fontWeight: '700' },
  checkmark: { fontSize: 16, color: '#2563eb', fontWeight: '700' },

  footer: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    gap: 10,
  },
  summaryStrip: {
    backgroundColor: '#f0f9ff',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderLeftWidth: 3,
    borderLeftColor: '#38bdf8',
  },
  summaryText: { fontSize: 13, color: '#0369a1', fontWeight: '500', lineHeight: 18 },
  countdownStrip: {
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderLeftWidth: 3,
    borderLeftColor: '#22c55e',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  countdownLabel: { fontSize: 13, color: '#15803d', fontWeight: '500' },
  countdownValue: { fontSize: 17, color: '#15803d', fontWeight: '700' },

  footerButtons: { flexDirection: 'row', gap: 10 },
  stopBtn: {
    backgroundColor: '#dc2626',
    borderRadius: 10,
    paddingVertical: 15,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  applyBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
  },
  applyBtnApplied: { backgroundColor: '#16a34a' },
  applyBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
});
