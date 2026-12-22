import { makeMutable } from 'react-native-reanimated';

/**
 * Bir pencere ya da alttan açılan sayfa ne kadar açık: 0 kapalı, 1 tam açık. Arkadaki ekran bu değere
 * bağlı olarak geri çekilir; sayfa parmakla indirilirken de aynı anda yerine döner.
 */
export const sceneDepth = makeMutable(0);
