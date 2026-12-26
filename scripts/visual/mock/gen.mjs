// Geçici: tasarım eskizleri. Gerçek uygulama değildir; ölçüler ve renkler buradan koda taşınır.
import { writeFileSync } from 'node:fs';
const css = `
*{box-sizing:border-box;margin:0;-webkit-font-smoothing:antialiased}
html,body{width:390px;height:844px;overflow:hidden;font-family:Roboto,"Noto Sans",sans-serif;color:#0a2a4a}
.world{position:absolute;inset:0;overflow:hidden}
.sky{position:absolute;inset:0;background:linear-gradient(180deg,#3FA9F0 0%,#6CC4F7 26%,#A6E0FB 50%,#DDF6FE 68%)}
.sun{position:absolute;left:-90px;top:-120px;width:420px;height:420px;background:radial-gradient(circle,rgba(255,255,240,.95) 0,rgba(255,252,220,.55) 14%,rgba(255,255,255,.22) 34%,transparent 66%)}
.world img{position:absolute}
.under .sky{background:linear-gradient(180deg,#8BEBF6 0%,#4FD3EE 16%,#22AEE2 46%,#0C82C6 78%,#0A6AAE 100%)}
.night .sky{background:#0a1c40 url(aurora.webp) center top/cover}
.glass{border-radius:22px;border:1px solid rgba(255,255,255,.9);background:
 radial-gradient(120% 46px at 50% 0,rgba(255,255,255,.9),rgba(255,255,255,0) 100%),
 linear-gradient(180deg,rgba(255,255,255,.80),rgba(255,255,255,.60) 48%,rgba(236,249,255,.70));
 box-shadow:inset 0 -14px 22px -14px rgba(120,214,255,.55),0 0 0 1px rgba(16,96,160,.20),0 12px 22px -12px rgba(6,60,120,.55)}
.gel{position:relative;border:0;display:flex;align-items:center;justify-content:center;border-radius:999px;font-weight:700;color:#0b3a66;
 background:linear-gradient(180deg,#fff 0,#F1FAFF 47%,#D3ECFB 50%,#EAF8FF 82%,#fff 100%);
 box-shadow:0 0 0 1px rgba(26,110,176,.38),inset 0 1px 0 #fff,inset 0 -3px 6px rgba(120,210,255,.55),0 4px 8px -3px rgba(8,66,122,.45)}
.gel.go{color:#fff;font-size:17px;text-shadow:0 1px 2px rgba(0,40,96,.7);
 background:radial-gradient(70% 60% at 50% 108%,rgba(140,255,255,.95),rgba(80,214,255,.5) 46%,transparent 100%),linear-gradient(180deg,#8CCBF8 0,#3E97E6 47%,#0A62C4 50%,#0B72D6 78%,#1AA2F0 100%);
 box-shadow:0 0 0 1px #0A4E9C,inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(255,255,255,.28),0 8px 16px -5px rgba(0,60,140,.7)}
.gel.go::before{content:"";position:absolute;left:12px;right:12px;top:2px;height:44%;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.85),rgba(255,255,255,.12))}
.gel>*{position:relative}
.seg{border-radius:999px;padding:4px;display:flex;background:linear-gradient(180deg,rgba(10,88,150,.34),rgba(120,200,240,.30));box-shadow:inset 0 2px 5px rgba(4,50,100,.45),0 1px 0 rgba(255,255,255,.8)}
.seg>div{flex:1;height:38px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:600;color:#0a2f55;border-radius:999px}
.seg .on{font-weight:700;background:linear-gradient(180deg,#fff,#F2FBFF 48%,#D9F0FC 51%,#fff);box-shadow:0 0 0 1px rgba(26,110,176,.35),0 2px 5px rgba(4,50,100,.35)}
.head{position:absolute;left:16px;right:16px;top:12px;display:flex;align-items:center;gap:10px}
.head h1{font-size:21px;font-weight:700;letter-spacing:-.2px;text-shadow:0 0 10px #fff,0 0 4px rgba(255,255,255,.9)}
.head small{display:block;font-size:12px;font-weight:500;color:#0d3a66;text-shadow:0 0 6px #fff}
.ib{width:44px;height:44px}
.chip{height:42px;border-radius:21px;font-size:14px}
.chip.on{color:#fff;text-shadow:0 1px 1px rgba(0,50,100,.6);background:radial-gradient(70% 70% at 50% 112%,rgba(190,255,220,.9),transparent),linear-gradient(180deg,#7ED6F5,#2BA7E2 48%,#0C7FC6 51%,#17A2E0);box-shadow:0 0 0 1px #0a5f9e,inset 0 1px 0 rgba(255,255,255,.85),0 3px 6px -2px rgba(0,60,120,.5)}
.dock{position:absolute;left:12px;right:12px;bottom:12px;height:66px;border-radius:33px;display:flex;padding:5px;backdrop-filter:blur(14px) saturate(1.5)}
.dock>div{flex:1;border-radius:28px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:11px;font-weight:600;color:#0c355c}
.dock .on{background:radial-gradient(80% 90% at 50% 116%,rgba(120,236,255,.9),transparent),linear-gradient(180deg,rgba(255,255,255,.95),rgba(224,245,255,.65) 48%,rgba(166,222,250,.62) 52%,rgba(226,250,255,.9));box-shadow:0 0 0 1px rgba(26,110,176,.4),inset 0 1px 0 #fff}
.dew{position:absolute;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 12%,rgba(255,255,255,.2) 26%,rgba(140,216,250,.20) 58%,rgba(20,110,180,.40) 92%,rgba(255,255,255,.7) 100%);box-shadow:0 2px 3px rgba(4,60,110,.35),inset 0 -2px 3px rgba(255,255,255,.95)}
.bub{position:absolute;border-radius:50%;background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.95) 0 7%,rgba(255,255,255,.0) 20%),radial-gradient(circle at 68% 78%,rgba(255,255,255,.55) 0,transparent 24%),radial-gradient(circle,transparent 56%,rgba(255,255,255,.28) 78%,rgba(255,255,255,.75) 96%);box-shadow:inset 0 0 12px rgba(255,200,250,.45),inset 4px -4px 14px rgba(140,255,240,.45),0 0 0 .5px rgba(255,255,255,.6)}

.dark{color:#F2FAFF}
.dark .glass{border-color:rgba(190,240,255,.45);background:radial-gradient(120% 44px at 50% 0,rgba(210,245,255,.34),rgba(210,245,255,0) 100%),linear-gradient(180deg,rgba(40,92,146,.62),rgba(14,46,92,.62) 48%,rgba(18,74,118,.62));box-shadow:inset 0 -14px 22px -14px rgba(90,255,220,.40),0 0 0 1px rgba(2,14,40,.55),0 12px 22px -12px rgba(0,6,24,.9)}
.dark .gel{color:#EAF8FF;background:radial-gradient(70% 60% at 50% 108%,rgba(110,255,230,.55),transparent),linear-gradient(180deg,#5C8FBE 0,#2F5F95 47%,#173F72 50%,#1C527F 100%);box-shadow:0 0 0 1px rgba(3,18,48,.9),inset 0 1px 0 rgba(255,255,255,.65),0 4px 8px -3px rgba(0,8,30,.8)}
.dark .gel svg [stroke="#0b4a84"]{stroke:#EAF8FF}.dark .gel svg circle[fill="#F4FBFF"]{fill:#1d4c7e}.dark .gel svg{color:#EAF8FF}.dark .gel svg[stroke]{stroke:#EAF8FF}.dark .gel svg[fill="#0b4a84"],.dark .gel svg path[fill="#0b4a84"]{fill:#EAF8FF}
.dark .gel.go{color:#04203E;text-shadow:0 1px 0 rgba(255,255,255,.5);background:radial-gradient(70% 60% at 50% 108%,rgba(230,255,190,.95),rgba(150,255,190,.5) 46%,transparent 100%),linear-gradient(180deg,#C9FFF0 0,#7FEBD2 47%,#35C9AE 50%,#3FD6B8 78%,#8CF5CF 100%);box-shadow:0 0 0 1px #0A5C5A,inset 0 1px 0 #fff,0 0 26px -4px rgba(90,255,220,.65)}
.dark .gel.go svg{fill:#04203E}
.dark .seg{background:linear-gradient(180deg,rgba(2,14,40,.66),rgba(20,70,120,.40));box-shadow:inset 0 2px 5px rgba(0,6,24,.8),0 1px 0 rgba(170,230,255,.35)}
.dark .seg>div{color:#CFE8F8}.dark .seg .on{color:#fff;background:linear-gradient(180deg,#6FA3CF,#3C70A6 48%,#235385 51%,#2F7197);box-shadow:0 0 0 1px rgba(3,18,48,.8),inset 0 1px 0 rgba(255,255,255,.6)}
.dark .chip.on{color:#04203E;text-shadow:none;background:radial-gradient(70% 70% at 50% 112%,rgba(240,255,190,.9),transparent),linear-gradient(180deg,#C9FFF0,#6FE3CC 48%,#35C9AE 51%,#63E6C2)}
.dark .dock>div{color:#E4F4FF}.dark .dock .on{background:radial-gradient(80% 90% at 50% 116%,rgba(110,255,226,.75),transparent),linear-gradient(180deg,rgba(150,205,240,.75),rgba(60,120,170,.55) 48%,rgba(26,80,130,.6) 52%,rgba(50,150,170,.7))}
.dark .head h1,.dark .head small{color:#F2FAFF;text-shadow:0 1px 4px rgba(0,10,40,.8)}
`;
const I = {
  // Renkli, parlak küçük nesneler: sekme ve düğme simgeleri.
  list: (s=26) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#CFE8F8"/></linearGradient><linearGradient id="pk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9F27A"/><stop offset="1" stop-color="#3FA62E"/></linearGradient></defs><rect x="6" y="3.5" width="20" height="25" rx="4" fill="url(#p)" stroke="#3A84BC" stroke-width="1.3"/><path d="M14.5 11.5h7.5M14.5 17h7.5M14.5 22.5h5" stroke="#5B9CCB" stroke-width="1.9" stroke-linecap="round"/><circle cx="10.6" cy="11.5" r="1.9" fill="url(#pk)"/><circle cx="10.6" cy="17" r="1.9" fill="url(#pk)"/><circle cx="10.6" cy="22.5" r="1.9" fill="#9CC9E6"/><path d="M7.5 7a2.8 2.8 0 0 1 2.8-2.6h11.4A2.8 2.8 0 0 1 24.500 7v3C19 12.500 12 12.500 7.500 10z" fill="#fff" opacity=".55"/></svg>`,
  globe: (s=26) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><defs><radialGradient id="g1" cx=".5" cy="1.02" r=".9"><stop offset="0" stop-color="#9FF6FF"/><stop offset=".45" stop-color="#25A8EA"/><stop offset="1" stop-color="#0B63B4"/></radialGradient></defs><circle cx="16" cy="16.5" r="12" fill="#EAF8FF" stroke="#0E5EA6" stroke-width="1.3"/><path d="M4.700 15.500C8 13.200 12 18 16 15.800S24 13.500 27.300 15.500A11.500 11.500 0 1 1 4.700 15.500Z" fill="url(#g1)"/><ellipse cx="14" cy="9.800" rx="7" ry="4" fill="#fff" opacity=".85"/><circle cx="19.500" cy="21" r="1.500" fill="#fff" opacity=".85"/><circle cx="16.500" cy="24" r="1" fill="#fff" opacity=".8"/></svg>`,
  hour: (s=26) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><defs><linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD977"/><stop offset="1" stop-color="#F08A1C"/></linearGradient></defs><rect x="6.500" y="3" width="19" height="4.200" rx="2.100" fill="url(#h1)" stroke="#B4640E"/><rect x="6.500" y="24.800" width="19" height="4.200" rx="2.100" fill="url(#h1)" stroke="#B4640E"/><path d="M9 7.200h14c0 5-4.500 6.300-4.500 8.800s4.500 3.800 4.500 8.800H9c0-5 4.500-6.300 4.500-8.800S9 12.200 9 7.200Z" fill="#E4F6FF" stroke="#3A84BC" stroke-width="1.200"/><path d="M11 23.700c.6-3 3-3.700 5-3.700s4.400.7 5 3.700Z" fill="#FFB52E"/><path d="M12 11.500h8c-1 1.800-2.900 2.700-4 3.800-1.100-1.100-3-2-4-3.800Z" fill="#FFB52E"/><path d="M10.800 8.300h3.200c0 3 1 4 1.200 5.200-2.400-1.300-4.200-2.600-4.400-5.200Z" fill="#fff" opacity=".9"/></svg>`,
  me: (s=26) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><defs><linearGradient id="m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B8EE6C"/><stop offset=".5" stop-color="#5DBB34"/><stop offset="1" stop-color="#8BE04E"/></linearGradient></defs><path d="M4.500 28c0-6.500 5-10 11.500-10s11.500 3.500 11.500 10Z" fill="url(#m1)" stroke="#2E7D1E" stroke-width="1.200"/><circle cx="16" cy="11" r="6.600" fill="url(#m1)" stroke="#2E7D1E" stroke-width="1.200"/><ellipse cx="14.500" cy="8.200" rx="4" ry="2.300" fill="#fff" opacity=".8"/><path d="M7.500 24c1.200-2.800 4.500-4 8.500-4s6 .8 7.500 2.200c-4-.6-9-.6-16 1.800Z" fill="#fff" opacity=".6"/></svg>`,
  gear: `<svg width="23" height="23" viewBox="0 0 24 24"><path d="M10.15 5.04L10.33 2.24L13.67 2.24L13.85 5.04L15.61 5.77L17.72 3.92L20.08 6.28L18.23 8.39L18.96 10.15L21.76 10.33L21.76 13.67L18.96 13.85L18.23 15.61L20.08 17.72L17.72 20.08L15.61 18.23L13.85 18.96L13.67 21.76L10.33 21.76L10.15 18.96L8.39 18.23L6.28 20.08L3.92 17.72L5.77 15.61L5.04 13.85L2.24 13.67L2.24 10.33L5.04 10.15L5.77 8.39L3.92 6.28L6.28 3.92L8.39 5.77Z" fill="#0b4a84" stroke="#0b4a84" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="#F4FBFF"/></svg>`,
  moon: `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500Z" fill="#0b4a84"/></svg>`,
  find: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0b4a84" stroke-width="2.300" stroke-linecap="round"><circle cx="10.500" cy="10.500" r="6"/><path d="M15.200 15.200 20 20"/></svg>`,
  back: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0b4a84" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10a7.500 7.500 0 1 1 .6 6M5 4.500V10h5.500"/></svg>`,
  next: `<svg width="24" height="24" viewBox="0 0 24 24" fill="#0b4a84"><path d="M5.500 6.200c0-1 1.100-1.600 1.900-1l7.300 5.600c.7.500.7 1.700 0 2.200l-7.300 5.700c-.8.600-1.900 0-1.900-1Z"/><rect x="16.500" y="5" width="2.800" height="14" rx="1.400"/></svg>`,
  play: `<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M7 5.200c0-1.200 1.300-1.900 2.300-1.300l10 6.500c.9.600.9 2 0 2.600l-10 6.500c-1 .7-2.300 0-2.300-1.200Z"/></svg>`,
  pause: `<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><rect x="5.500" y="4" width="4.600" height="16" rx="1.800"/><rect x="13.900" y="4" width="4.600" height="16" rx="1.800"/></svg>`,
  grid: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0b4a84" stroke-width="2"><rect x="3.500" y="3.500" width="7" height="7" rx="2"/><rect x="13.500" y="3.500" width="7" height="7" rx="2"/><rect x="3.500" y="13.500" width="7" height="7" rx="2"/><rect x="13.500" y="13.500" width="7" height="7" rx="2" fill="#2BA7E2"/></svg>`,
};
const wave = (y, a, off, w = 400) => { let d = `M${-w / 2} ${y}`; for (let x = -w / 2; x <= w; x += 4) d += `L${x} ${(y + a * Math.sin((x + off) / 200 * Math.PI * 4)).toFixed(2)}`; return d + 'V240H-200Z'; };
/** level 0..1 su, beads: yanan, kurulu */
export const globe = ({ size, level, wound = 0, lit = 0, time, note, crown, dark = false }) => {
  const y = 172 - 144 * level;
  const beads = Array.from({ length: 24 }, (_, i) => {
    const a = i / 24 * 2 * Math.PI - Math.PI / 2, x = 100 + 88 * Math.cos(a), yy = 100 + 88 * Math.sin(a), on = i < lit, set = i < wound;
    return `<g transform="translate(${x.toFixed(2)} ${yy.toFixed(2)})"><circle r="4.700" fill="url(#${on ? 'bOn' : set ? 'bSet' : 'bOff'})" stroke="${on ? '#2C7A12' : set ? '#0A5FA6' : 'rgba(18,96,158,.55)'}" stroke-width=".7"/><ellipse cx="-.6" cy="-1.900" rx="2.500" ry="1.500" fill="#fff" opacity="${on || set ? .85 : .95}"/></g>`;
  }).join('');
  const c = crown === undefined ? '' : (() => { const a = crown / 60 * 2 * Math.PI - Math.PI / 2; return `<g transform="translate(${100 + 88 * Math.cos(a)} ${100 + 88 * Math.sin(a)})"><circle r="17" fill="url(#sunG)"/><circle r="11" fill="url(#sun)" stroke="#B96A08" stroke-width=".8"/><ellipse cx="-1" cy="-4.600" rx="7" ry="4" fill="#fff" opacity=".82"/></g>`; })();
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" style="overflow:visible"><defs>
  <clipPath id="ball"><circle cx="100" cy="100" r="75"/></clipPath>
  <radialGradient id="air" cx=".5" cy=".34" r=".72"><stop offset="0" stop-color="#fff" stop-opacity=".78"/><stop offset=".6" stop-color="#D8F3FF" stop-opacity=".62"/><stop offset="1" stop-color="#7CC6EE" stop-opacity=".85"/></radialGradient>
  <linearGradient id="wat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8DEBFA"/><stop offset=".32" stop-color="#4CC9F1"/><stop offset=".7" stop-color="#1C9BE0"/><stop offset="1" stop-color="#0A6CC0"/></linearGradient>
  <radialGradient id="cau" cx=".5" cy="1" r=".62"><stop offset="0" stop-color="#D6FFE9" stop-opacity=".95"/><stop offset=".4" stop-color="#7DF3FF" stop-opacity=".6"/><stop offset="1" stop-color="#4CC9F1" stop-opacity="0"/></radialGradient>
  <radialGradient id="rim" cx=".5" cy=".5" r=".5"><stop offset=".80" stop-color="#0A5CA8" stop-opacity="0"/><stop offset=".93" stop-color="#0A5CA8" stop-opacity=".30"/><stop offset=".985" stop-color="#083F7C" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></radialGradient>
  <linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".96"/><stop offset="1" stop-color="#fff" stop-opacity=".10"/></linearGradient>
  <radialGradient id="bOff" cx=".5" cy=".9" r=".9"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#A9D8F2" stop-opacity=".8"/></radialGradient>
  <radialGradient id="bSet" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#9FF6FF"/><stop offset=".5" stop-color="#2AA6EA"/><stop offset="1" stop-color="#0B66BA"/></radialGradient>
  <radialGradient id="bOn" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#F0FFA6"/><stop offset=".5" stop-color="#84D63A"/><stop offset="1" stop-color="#3B9A1E"/></radialGradient>
  <radialGradient id="sun" cx=".5" cy="1" r="1.050"><stop offset="0" stop-color="#FFF6B0"/><stop offset=".45" stop-color="#FFC02E"/><stop offset="1" stop-color="#F0860C"/></radialGradient>
  <radialGradient id="sunG"><stop offset=".55" stop-color="#FFE27A" stop-opacity=".75"/><stop offset="1" stop-color="#FFE27A" stop-opacity="0"/></radialGradient>
  <radialGradient id="sh"><stop offset="0" stop-color="#063A70" stop-opacity=".42"/><stop offset="1" stop-color="#063A70" stop-opacity="0"/></radialGradient></defs>
  
  <circle cx="100" cy="100" r="75" fill="url(#air)"/>
  <g clip-path="url(#ball)">
    <path d="${wave(y - 2.500, 3, 60)}" fill="#A9F0FB" opacity=".75"/>
    <path d="${wave(y, 3, 0)}" fill="url(#wat)"/><path d="${wave(y, 3, 0)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1.100"/>
    <circle cx="100" cy="100" r="75" fill="url(#cau)"/>
    ${[[62, 150, 3], [70, 134, 2], [128, 156, 4], [138, 140, 2.200], [118, 165, 2], [84, 162, 2.400]].map(([x, yy, r]) => yy > y + 4 ? `<circle cx="${x}" cy="${yy}" r="${r}" fill="#fff" fill-opacity=".28" stroke="#fff" stroke-opacity=".9" stroke-width=".7"/>` : '').join('')}
  </g>
  <circle cx="100" cy="100" r="75" fill="url(#rim)"/>
  <path d="M100 28.500C134 28.500 160 49 165 71C146 86 122 79 100 79S54 86 35 71C40 49 66 28.500 100 28.500Z" fill="url(#gl)" opacity=".62"/>
  <path d="M44 146A73 73 0 0 0 156 146" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".55"/>
  ${beads}${c}
  <text x="100" y="112" text-anchor="middle" font-size="41" font-weight="500" letter-spacing="-.8" fill="#06284A" style="paint-order:stroke;filter:drop-shadow(0 0 5px rgba(255,255,255,.95))">${time}</text>
  <text x="100" y="131" text-anchor="middle" font-size="12" font-weight="600" fill="#06305A" style="filter:drop-shadow(0 0 4px rgba(255,255,255,.95))">${note}</text></svg>`;
};
const world = (kind) => kind === 'under' ? `<div class="world under"><div class="sky"></div>
  <img src="caustic.webp" style="left:-60px;bottom:-30px;width:510px;height:230px;opacity:.34;transform:perspective(300px) rotateX(48deg);transform-origin:50% 100%;-webkit-mask-image:linear-gradient(transparent,#000 60%)">
  <img src="rays.webp" style="left:-40px;top:0;width:520px;height:844px;opacity:.85">
  ${[[26, 610, 16], [58, 560, 8], [340, 640, 22], [364, 596, 10], [318, 700, 9], [48, 720, 12], [20, 180, 7], [366, 210, 11]].map(([x, y, s]) => `<div class="bub" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px"></div>`).join('')}</div>`
  : `<div class="world ${kind}"><div class="sky"></div>${kind === 'night' ? '' : '<div class="sun"></div>'}
  ${kind === 'night' ? '' : '<img src="cloud-a.webp" style="left:20px;top:58px;width:470px"><img src="cloud-b.webp" style="left:-120px;top:300px;width:300px;opacity:.95"><img src="cloud-b.webp" style="left:250px;top:420px;width:230px;opacity:.85">'}
  <img src="meadow.webp" style="left:-60px;bottom:0;width:560px;${kind === 'night' ? 'filter:brightness(.36) saturate(1.25) hue-rotate(42deg)' : ''}"></div>`;
const dock = (on) => `<div class="dock glass">${[['Liste', I.list()], ['Odak', I.globe()], ['Geri Sayım', I.hour()], ['Profil', I.me()]].map(([l, i], n) => `<div class="${n === on ? 'on' : ''}">${i}<span>${l}</span></div>`).join('')}</div>`;
const page = (body, night = false) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body class="${night ? 'dark' : ''}">${body}`;
const at = (x, y, w, h, extra = '') => `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${extra}`;
const focus = (kind, g, label, icon) => page(`${world(kind)}
  <div class="head">${I.globe(40)}<div style="flex:1"><h1>Butino</h1><small>Odak zamanlayıcı</small></div><div class="gel ib">${I.grid}</div><div class="gel ib">${I.moon}</div><div class="gel ib">${I.gear}</div></div>
  <div class="seg" style="${at(16, 72, 358, 46)}"><div class="on">Pomodoro</div><div>Kronometre</div></div>
  <div class="seg" style="${at(16, 128, 358, 40)}padding:3px"><div class="on" style="height:34px">Odak</div><div style="height:34px">Kısa</div><div style="height:34px">Uzun</div></div>
  <div class="glass" style="${at(16, 178, 358, 50)}display:flex;align-items:center;padding:0 14px;gap:10px;font-size:14px;font-weight:700"><span style="width:10px;height:10px;border-radius:5px;background:radial-gradient(circle at 50% 100%,#FFC7C7,#E0384A 70%);box-shadow:0 0 0 1px #A51F30"></span>Matematik finaline çalış</div>
  <div style="${at(55, 238, 280, 280)}">${globe({ size: 280, ...g })}</div>
  <div style="${at(16, 524, 358, 42)}display:flex;gap:8px">${['15 dk', '25 dk', '50 dk', 'Özel'].map((t, i) => `<div class="gel chip ${i === 1 ? 'on' : ''}" style="flex:${i === 3 ? 1.5 : 1}">${t}</div>`).join('')}</div>
  <div class="glass" style="${at(16, 576, 358, 40)}border-radius:20px;display:flex;align-items:center;justify-content:space-between;padding:0 16px;font-size:13px;font-weight:600"><span>2 / 4 tur</span><span>Bugün · <b>50 dk</b></span></div>
  <div style="${at(16, 690, 358, 56)}display:flex;gap:10px"><div class="gel" style="width:56px">${I.back}</div><div class="gel go" style="flex:1;gap:9px">${icon}<span>${label}</span></div><div class="gel" style="width:56px">${I.next}</div></div>
  ${dock(1)}`, kind === 'night');
const row = (y, h, title, note, meta, color, done) => `<div class="glass" style="${at(16, y, 358, h)}border-radius:20px;display:flex;align-items:center;gap:12px;padding:0 12px 0 14px;${done ? 'opacity:.86;' : ''}">
  <div style="width:28px;height:28px;flex:none;border-radius:14px;${done ? 'background:radial-gradient(80% 80% at 50% 110%,#F0FFA6,#84D63A 50%,#2E8E16);box-shadow:0 0 0 1px #2C7A12,inset 0 1px 0 #fff' : 'background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,.35) 34%,rgba(150,214,246,.35));box-shadow:0 0 0 1.500px rgba(16,92,156,.65),inset 0 -3px 5px rgba(255,255,255,.95),inset 0 2px 4px rgba(16,92,156,.28)'};display:flex;align-items:center;justify-content:center">${done ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>' : ''}</div>
  <div style="flex:1;min-width:0"><div style="font-size:15.500px;font-weight:700;${done ? 'text-decoration:line-through;opacity:.72' : ''}">${title}</div>${note ? `<div style="font-size:13px;color:#1d4469;margin-top:2px">${note}</div>` : ''}<div style="font-size:12px;font-weight:600;color:#1d4469;margin-top:4px;display:flex;align-items:center;gap:6px"><i style="width:9px;height:9px;border-radius:5px;background:radial-gradient(circle at 50% 110%,#fff,${color} 62%);box-shadow:0 0 0 .8px ${color}"></i>${meta}</div></div>
  ${done ? '' : `<div class="gel" style="width:40px;height:40px"><svg width="17" height="17" viewBox="0 0 24 24" fill="#0b6fc4"><path d="M7 5.200c0-1.200 1.300-1.900 2.300-1.300l10 6.500c.9.600.9 2 0 2.600l-10 6.500c-1 .7-2.300 0-2.300-1.200Z"/></svg></div>`}</div>`;
const list = (kind) => page(`${world(kind)}
  <div class="glass" style="${at(12, 10, 366, 108)}"><div style="display:flex;align-items:center;gap:10px;padding:12px 12px 0 14px"><div class="bub" style="position:relative;width:48px;height:48px;background-color:rgba(120,206,248,.35)"></div><div style="flex:1"><div style="font-size:21px;font-weight:700">Butino</div><div style="font-size:12.500px;font-weight:600;color:#1d4469">5 görev</div></div><div class="gel ib">${I.find}</div><div class="gel ib">${I.moon}</div><div class="gel ib">${I.gear}</div></div>
  <div style="display:flex;align-items:center;gap:10px;margin:14px 16px 0"><div style="flex:1;height:12px;border-radius:6px;background:linear-gradient(180deg,rgba(10,88,150,.38),rgba(140,210,245,.35));box-shadow:inset 0 1px 3px rgba(4,50,100,.5),0 1px 0 #fff;overflow:hidden"><div style="width:36%;height:100%;border-radius:6px;background:linear-gradient(180deg,#E9FFB0,#8ADB3E 46%,#4DAE1F 52%,#A6EE5A);box-shadow:0 0 0 1px #3B8F18"></div></div><b style="font-size:13px">2/7</b></div></div>
  <div class="seg" style="${at(16, 130, 358, 44)}"><div class="on" style="height:36px">Tümü 7</div><div style="height:36px">Aktif 5</div><div style="height:36px">Biten 2</div></div>
  <div style="${at(16, 184, 358, 42)}display:flex;gap:8px"><div class="gel chip" style="width:96px">Bugün</div><div class="gel chip" style="flex:1;justify-content:space-between;padding:0 18px">Kategoriler <span>⌄</span></div></div>
  ${row(238, 92, 'Matematik finaline çalış', 'Önce türev, sonra integral soruları', 'Acil', '#E0384A')}${row(340, 70, 'Topluluk sunumunu bitir', '', 'İş', '#7A5BD8')}${row(420, 88, 'Market alışverişi', 'Süt, yumurta, kahve', 'Kişisel', '#3FA62E')}${row(518, 70, 'Akşam yürüyüşü', '', 'Kişisel', '#3FA62E')}${row(598, 66, 'E-postaları yanıtla', '', 'İş', '#7A5BD8', true)}
  <div class="gel go" style="${at(316, 690, 60, 60)}font-size:30px;font-weight:400"><svg width="26" height="26" viewBox="0 0 24 24" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>${dock(0)}`);
const out = process.argv[2] ?? '.';
writeFileSync(out + '/1-odak.html', focus('day', { level: .52, wound: 10, time: '25:00', note: 'Hazır', crown: 25 }, 'Başlat', I.play));
writeFileSync(out + '/2-dalis.html', focus('under', { level: .56, lit: 11, time: '13:42', note: 'Odakta' }, 'Duraklat', I.pause));
writeFileSync(out + '/3-liste.html', list('day'));
writeFileSync(out + '/4-gece.html', focus('night', { level: .52, wound: 10, time: '25:00', note: 'Hazır', crown: 25 }, 'Başlat', I.play));
