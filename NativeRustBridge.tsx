import { NativeModules, NativeEventEmitter } from 'react-native';

const { RustBridge } = NativeModules;
export const rustBridgeEvents = new NativeEventEmitter(RustBridge);

export const setInitialTimeout = (seconds: number): Promise<boolean> =>
  RustBridge.setInitialTimeout(seconds);

export const startCountdown = (
  countdownSeconds: number,
  targetTimeoutSeconds: number,
): Promise<void> => RustBridge.startCountdown(countdownSeconds, targetTimeoutSeconds);

export const stopCountdown = (): Promise<void> => RustBridge.stopCountdown();

export const getSystemTimeout = (): Promise<number> =>
  RustBridge.getSystemTimeout();

export const checkWriteSettingsPermission = (): Promise<boolean> =>
  RustBridge.checkWriteSettingsPermission();

export const openWriteSettingsScreen = (): void =>
  RustBridge.openWriteSettingsScreen();
