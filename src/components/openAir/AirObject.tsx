import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export type AirObjectName = 'index' | 'pomodoro' | 'countdown' | 'profile';

/** Sekmelerin küçük, parlak nesneleri: kâğıt, su küresi, kum saati ve insan. Hepsinin ışığı yukarıdan gelir. */
export const AirObject = React.memo(function AirObject({ name, size = 26 }: { name: AirObjectName; size?: number }) {
  const id = `air-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const at = (key: string) => `url(#${id}-${key})`;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {name === 'index' && (
        <>
          <Defs>
            <LinearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" /><Stop offset="1" stopColor="#CBE7F9" /></LinearGradient>
            <LinearGradient id={`${id}-dot`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#CFF584" /><Stop offset="1" stopColor="#3FA62E" /></LinearGradient>
          </Defs>
          <Rect x={6} y={3.5} width={20} height={25} rx={4.4} fill={at('paper')} stroke="#2F7DB8" strokeWidth={1.4} />
          <Path d="M14.6 11.5H22M14.6 17H22M14.6 22.5h4.9" stroke="#4F95C9" strokeWidth={2} strokeLinecap="round" />
          <Circle cx={10.6} cy={11.5} r={2.1} fill={at('dot')} />
          <Circle cx={10.6} cy={17} r={2.1} fill={at('dot')} />
          <Circle cx={10.6} cy={22.5} r={2.1} fill="#8FC4E6" />
          <Path d="M7.5 8a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v2C19 12.5 13 12.5 7.5 10Z" fill="#FFFFFF" opacity={0.6} />
        </>
      )}
      {name === 'pomodoro' && (
        <>
          <Defs>
            <RadialGradient id={`${id}-sea`} cx="0.5" cy="1.02" r="0.9"><Stop offset="0" stopColor="#A6FAFF" /><Stop offset="0.45" stopColor="#25A8EA" /><Stop offset="1" stopColor="#0B63B4" /></RadialGradient>
          </Defs>
          <Circle cx={16} cy={16.5} r={12} fill="#EAF8FF" stroke="#0E5EA6" strokeWidth={1.4} />
          <Path d="M4.7 15.5C8 13.2 12 18 16 15.8S24 13.5 27.3 15.5A11.4 11.4 0 1 1 4.7 15.5Z" fill={at('sea')} />
          <Ellipse cx={14} cy={9.8} rx={7} ry={4} fill="#FFFFFF" opacity={0.88} />
          <Circle cx={19.5} cy={21} r={1.5} fill="#FFFFFF" opacity={0.85} />
          <Circle cx={16.5} cy={24} r={1} fill="#FFFFFF" opacity={0.8} />
        </>
      )}
      {name === 'countdown' && (
        <>
          <Defs>
            <LinearGradient id={`${id}-cap`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFE08A" /><Stop offset="1" stopColor="#EE861A" /></LinearGradient>
          </Defs>
          <Path d="M9 7.2h14c0 5-4.5 6.3-4.5 8.8s4.5 3.8 4.5 8.8H9c0-5 4.5-6.3 4.5-8.8S9 12.2 9 7.2Z" fill="#E8F8FF" stroke="#2F7DB8" strokeWidth={1.4} />
          <Path d="M10.9 23.8c.6-3.1 3-3.9 5.1-3.9s4.5.8 5.1 3.9Z" fill="#FFB52E" />
          <Path d="M12 11.5h8c-1 1.8-2.9 2.7-4 3.8-1.1-1.1-3-2-4-3.8Z" fill="#FFB52E" />
          <Path d="M10.8 8.3h3.2c0 3 1 4 1.2 5.2-2.4-1.3-4.2-2.6-4.4-5.2Z" fill="#FFFFFF" opacity={0.95} />
          <Rect x={6.3} y={3} width={19.4} height={4.6} rx={2.3} fill={at('cap')} stroke="#A95C0B" strokeWidth={1.1} />
          <Rect x={6.3} y={24.4} width={19.4} height={4.6} rx={2.3} fill={at('cap')} stroke="#A95C0B" strokeWidth={1.1} />
        </>
      )}
      {name === 'profile' && (
        <>
          <Defs>
            <LinearGradient id={`${id}-leaf`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#C6F47E" /><Stop offset="0.5" stopColor="#5DBB34" /><Stop offset="1" stopColor="#93E655" /></LinearGradient>
          </Defs>
          <Path d="M4.5 28c0-6.5 5-10 11.5-10s11.5 3.5 11.5 10Z" fill={at('leaf')} stroke="#2A7419" strokeWidth={1.3} strokeLinejoin="round" />
          <Circle cx={16} cy={11} r={6.7} fill={at('leaf')} stroke="#2A7419" strokeWidth={1.3} />
          <Ellipse cx={14.6} cy={8.3} rx={4.1} ry={2.4} fill="#FFFFFF" opacity={0.85} />
          <Path d="M7.5 24c1.2-2.8 4.5-4 8.5-4s6 .8 7.5 2.2c-4-.6-9-.6-16 1.8Z" fill="#FFFFFF" opacity={0.62} />
        </>
      )}
    </Svg>
  );
});
