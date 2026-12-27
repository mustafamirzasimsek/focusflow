export type NativePomodoroAlertState = 'unsupported' | 'ask' | 'blocked' | 'allowed' | 'approximate';

export type NativePomodoroPlan = {
  deadline: number;
  focus: boolean;
  sound: boolean;
  vibration: boolean;
  label: string;
  message: string;
};
