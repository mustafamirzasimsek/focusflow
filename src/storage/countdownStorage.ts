import AsyncStorage from '@react-native-async-storage/async-storage';
import { salvageCountdowns } from '../utils/countdown.ts';
import { createStoredList } from './guardedJson.ts';

export const COUNTDOWNS_KEY = '@butino/countdowns_v1';
export const countdownList = createStoredList(AsyncStorage, COUNTDOWNS_KEY, salvageCountdowns);
