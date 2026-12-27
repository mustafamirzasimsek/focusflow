import { Platform } from 'react-native';

/**
 * Çerçevesi odaklanınca renk değiştiren yazı alanları. Web'deki genel odak halkası bu alanlarda
 * çerçevenin içinde ikinci bir kutu çizmesin; kural `app/_layout.tsx` içindedir.
 */
export const FRAMED_FIELD: object = Platform.OS === 'web' ? { dataSet: { framedField: '' } } : {};
