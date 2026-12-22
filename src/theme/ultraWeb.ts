const U = 'html[data-theme="ultra-liquid"]';
const L = `${U}[data-ulg-variant="light"]`;
const sur = '[data-ultra-surface]';
const glass = (parts: string) => ':is(' + parts.split(' ').map(role => `[data-ultra-surface="${role}"]`).join(',') + ')';
/** Kesme kenarı olan yüzeyler. */
const rich = glass('dock hero card modal pill hero-pill');
const floats = glass('dock hero modal hero-pill');
const pill = glass('pill hero-pill');
/** Altından içerik geçen yüzeyler. Diğerlerinin arkası zaten yumuşak ışıktır, bulanıklık gerekmez. */
const blur = glass('dock modal');

/**
 * Ultra Liquid Glass: kesme kristal. Işık günün saatine göre döner (`--ulg-sun`), cam kenarları ona
 * bakar; kaydırınca kartın üstünden bir parıltı geçer. Bunun dışında hiçbir şey kendi kendine oynamaz.
 */
export const ULTRA_LIQUID_CSS = `
${U} {
  --ulg-fill-primary: linear-gradient(176deg, rgba(255,255,255,.115) 0%, rgba(255,255,255,.035) 34%, rgba(255,255,255,.06) 100%);
  --ulg-fill-elevated: linear-gradient(176deg, rgba(255,255,255,.17) 0%, rgba(255,255,255,.06) 46%, rgba(255,255,255,.10) 100%);
  --ulg-fill-recessed: linear-gradient(180deg, rgba(0,3,12,.36) 0%, rgba(0,3,12,.10) 46%, rgba(255,255,255,.03) 100%);
  --ulg-backdrop-hero: blur(24px) saturate(180%) brightness(1.06);
  --ulg-backdrop-card: blur(18px) saturate(160%);
  --ulg-bevel-primary: inset 0 1px 0 rgba(255,255,255,.20), inset 0 -18px 34px -26px rgba(170,215,255,.28);
  --ulg-bevel-pill: inset 0 1px 0 rgba(255,255,255,.30), inset 0 -8px 14px -10px rgba(170,215,255,.26);
  --ulg-bevel-recessed: inset 0 2px 7px rgba(0,3,12,.62), 0 1px 0 rgba(255,255,255,.09);
  --ulg-shadow-float: 0 26px 48px -26px rgba(0,2,12,.95), 0 2px 8px -2px rgba(0,2,12,.42);
  --ulg-shadow-hover: 0 30px 54px -24px rgba(0,2,12,.98), 0 3px 10px -2px rgba(0,2,12,.5);
  --ulg-spring: cubic-bezier(.22,1.15,.36,1);
  --ulg-fluid: cubic-bezier(.16,1,.3,1);
  --ulg-solid: #18233C;
  --ulg-line: rgba(255,255,255,.10);
  --ulg-rim-hi: rgba(255,255,255,.80);
  --ulg-rim-mid: rgba(255,255,255,.13);
  --ulg-rim-ice: rgba(150,225,255,.34);
  --ulg-rim-rose: rgba(226,178,255,.42);
  --ulg-glint: rgba(214,238,255,.10);
}
${U} ${sur} {
  --ulg-radius: 26px;
  --ulg-fill: var(--ulg-fill-primary);
  --ulg-bevel: var(--ulg-bevel-primary);
  --ulg-tint: rgb(13 21 42 / .74);
  --ulg-elevation: 0 14px 26px -20px rgba(0,2,12,.9);
  --ulg-material: var(--ulg-backdrop-card);
  background-color: var(--ulg-tint) !important;
  background-image: var(--ulg-fill) !important;
  border-color: transparent !important;
  border-radius: var(--ulg-radius) !important;
  box-shadow: var(--ulg-bevel), var(--ulg-elevation) !important;
}
${U} ${rich} { isolation: isolate; }
${U} ${floats} { --ulg-elevation: var(--ulg-shadow-float); }
${U} ${blur} {
  -webkit-backdrop-filter: var(--ulg-material);
  backdrop-filter: var(--ulg-material);
}
${U} ${blur} ${blur},
${U}:has([data-ultra-surface="modal"]) [data-ultra-surface="dock"] {
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}
${U} [data-ultra-surface="dock"] {
  --ulg-radius: 9999px;
  --ulg-material: var(--ulg-backdrop-hero);
  --ulg-bevel: var(--ulg-bevel-pill);
  --ulg-tint: rgb(15 24 46 / .82);
  position: absolute !important;
  z-index: 70;
  bottom: max(10px,env(safe-area-inset-bottom,0px)) !important;
  align-self: center;
  max-width: min(calc(100% - 24px),520px);
}
${U} [data-ultra-surface="modal"] {
  --ulg-fill: var(--ulg-fill-elevated);
  --ulg-tint: rgb(14 22 42 / .94);
}
${U} ${pill} {
  --ulg-radius: 15px;
  --ulg-bevel: var(--ulg-bevel-pill);
  --ulg-fill: var(--ulg-fill-elevated);
  --ulg-tint: rgb(24 36 64 / .84);
  --ulg-elevation: 0 8px 14px -11px rgba(0,2,12,.9);
}
${U} [data-ultra-surface="hero-pill"] { --ulg-radius: 18px; }
${U} ${sur}[data-ultra-accent] {
  --ulg-tint: #a3e3fa;
  --ulg-fill: linear-gradient(176deg,rgba(255,255,255,.62),rgba(255,255,255,.08) 52%,rgba(92,132,214,.30));
  --ulg-bevel: inset 0 1px 0 #fff, inset 0 -1px 0 rgba(60,96,170,.35);
  --ulg-elevation: 0 14px 24px -14px rgba(99,196,238,.62);
}
${U} [data-ultra-surface="recessed"] {
  --ulg-radius: 16px;
  --ulg-fill: var(--ulg-fill-recessed);
  --ulg-bevel: var(--ulg-bevel-recessed);
  --ulg-tint: rgb(8 14 32 / .52);
  --ulg-elevation: 0 0 0 0 transparent;
}
${U} [data-ultra-surface="hero"] > [data-ultra-surface="recessed"] { --ulg-radius: 18px; }
${U} [data-ultra-surface="recessed"]:focus-within {
  outline: 1.5px solid #b5eaff !important; outline-offset: -1.5px !important;
}
${U} [data-ultra-surface="indicator"] {
  --ulg-radius: 13px;
  --ulg-fill: linear-gradient(176deg,rgba(235,247,255,.26),rgba(200,226,255,.10) 60%,rgba(214,190,255,.16));
  --ulg-tint: rgb(46 68 108 / .86);
  --ulg-bevel: inset 0 1px 0 rgba(255,255,255,.42), inset 0 0 0 .5px rgba(255,255,255,.14);
  --ulg-elevation: 0 5px 10px -6px rgba(0,2,12,.9);
}
${U} [data-ultra-surface="dock"] [data-ultra-surface="indicator"] { --ulg-radius: 9999px; }
${U} [data-ultra-surface="row"] {
  --ulg-radius: 18px;
  --ulg-fill: linear-gradient(176deg,rgba(255,255,255,.085),rgba(255,255,255,.02) 58%);
  --ulg-tint: rgb(14 23 46 / .70);
  --ulg-bevel: inset 0 1px 0 rgba(255,255,255,.17), inset 0 0 0 1px rgba(255,255,255,.045);
  --ulg-elevation: 0 12px 20px -17px rgba(0,2,12,.9);
}
${U} [data-ultra-surface="row"]:hover { --ulg-tint: rgb(24 38 72 / .86); }
/* Biten görev: ışığı sönmüş, zemine oturmuş cam. */
${U} [data-ultra-surface="row-rest"] {
  --ulg-radius: 18px;
  --ulg-fill: linear-gradient(rgba(255,255,255,0),rgba(255,255,255,0));
  --ulg-tint: rgb(5 9 22 / .42);
  --ulg-bevel: inset 0 0 0 1px rgba(255,255,255,.055);
  --ulg-elevation: 0 0 0 0 transparent;
}
${U} #root ${sur}:focus-visible { outline: 2px solid #bbe9ff !important; outline-offset: -3px !important; }
${U} ${rich}::before, ${U} ${rich}::after {
  content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none;
}
/* Kesme kenar: ışığa bakan taraf parlar, karşı taraf ışığı renklerine ayırır. */
${U} ${rich}::before {
  z-index:2; padding:1px;
  background:
    radial-gradient(90px 56px at var(--rim-x,-60px) var(--rim-y,-60px),var(--ulg-rim-hi),transparent 90%),
    linear-gradient(var(--ulg-sun,160deg),var(--ulg-rim-hi) 0%,var(--ulg-rim-mid) 24%,rgba(255,255,255,.04) 56%,var(--ulg-rim-ice) 80%,var(--ulg-rim-rose) 100%);
  -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
  mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
  -webkit-mask-composite:xor;mask-composite:exclude;
}
/* Parıltı yazının altındadır; cam okunurluğu azaltmaz. */
${U} ${rich}::after {
  z-index:-1;
  background:
    radial-gradient(150px 110px at var(--x,-120px) var(--y,-120px),var(--ulg-glint),transparent 100%),
    linear-gradient(112deg,transparent 34%,var(--ulg-glint) 47%,var(--ulg-glint) 52%,transparent 64%) 50% 0 / 280% 100% no-repeat;
}
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion:no-preference) {
    ${U} ${glass('hero card')}::after {
      animation: butino-ulg-catch linear both;
      animation-timeline: view(block);
    }
    @keyframes butino-ulg-catch {
      from { background-position: 0 0, 96% 0; }
      to { background-position: 0 0, 4% 0; }
    }
  }
}
${U}[data-ulg-paused] ${rich}::after { animation-play-state: paused; }
${U} ${floats}[data-ulg-hover="true"] { --ulg-elevation: var(--ulg-shadow-hover); }
${U} [data-ulg-ripple] {
  position:absolute;left:var(--press-x);top:var(--press-y);
  width:86px;height:86px;margin:-43px;
  border-radius:50%;pointer-events:none;
  background:radial-gradient(circle,rgba(214,240,255,.26),rgba(214,240,255,.08) 46%,transparent 70%);
  animation:butino-ulg-ripple 460ms var(--ulg-fluid) both;
}
@keyframes butino-ulg-ripple {
  from { transform:scale(.2);opacity:1; }
  to { transform:scale(2.2);opacity:0; }
}
${U} [data-ulg-sweep] {
  position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;
}
${U} [data-ulg-sweep]::before {
  content:"";position:absolute;inset:0;
  background:linear-gradient(112deg,transparent 30%,rgba(255,255,255,.22) 50%,transparent 70%);
  animation:butino-ulg-sweep 620ms var(--ulg-fluid) both;
}
@keyframes butino-ulg-sweep {
  from { transform:translate3d(-110%,0,0);opacity:0; }
  29% { opacity:.7; }
  to { transform:translate3d(120%,0,0);opacity:0; }
}
@supports (backdrop-filter:url("#butino-ultra-lens")) {
  ${U}[data-ulg-svg] [data-ulg-lens="on"] {
    backdrop-filter:url("#butino-ultra-lens") var(--ulg-backdrop-hero);
  }
}
/* During gesture/scroll, keep the optical displacement rather than snapping
   to a flat dock. Drop the expensive broad blur pass until the track settles. */
${U}:is([data-ulg-busy],[data-ulg-dock-touch]) [data-ultra-surface="dock"] {
  -webkit-backdrop-filter: blur(8px) saturate(145%);
  backdrop-filter: blur(8px) saturate(145%);
}
@supports (backdrop-filter:url("#butino-ultra-lens")) {
  ${U}[data-ulg-svg]:is([data-ulg-busy],[data-ulg-dock-touch]) [data-ultra-surface="dock"][data-ulg-lens="on"] {
    backdrop-filter:url("#butino-ultra-lens") saturate(145%) brightness(1.05);
  }
}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))) {
  ${U} ${blur} { --ulg-tint:var(--ulg-solid); }
}
@supports not ((mask-composite:exclude) or (-webkit-mask-composite:xor)) {
  ${U} ${rich}::before { display:none; }
}
@media (prefers-reduced-motion:reduce) {
  ${U} [data-ulg-ripple], ${U} [data-ulg-sweep] { display:none; }
}
@media (prefers-reduced-transparency:reduce), (prefers-contrast:more), (forced-colors:active) {
  ${U} [data-testid="ulg-canvas"] > div { display:none; }
  ${U} ${sur} { background-color:var(--ulg-solid) !important; background-image:none !important; box-shadow:none !important; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; }
  ${U} ${sur}[data-ultra-accent] { background-color:#a3e3fa !important; }
  ${U} ${rich}::before, ${U} ${rich}::after { display:none; }
}

/* Gündüz kristali: ölçüler aynı, ışık başka. */
${L} {
  --ulg-fill-primary: linear-gradient(176deg,rgba(255,255,255,.86),rgba(255,255,255,.26) 40%,rgba(255,255,255,.46));
  --ulg-fill-elevated: linear-gradient(176deg,rgba(255,255,255,.96),rgba(255,255,255,.44) 52%,rgba(255,255,255,.62));
  --ulg-fill-recessed: linear-gradient(180deg,rgba(40,70,120,.13),rgba(40,70,120,.03) 40%,rgba(255,255,255,.18));
  --ulg-backdrop-hero: blur(24px) saturate(160%) brightness(1.03);
  --ulg-backdrop-card: blur(18px) saturate(145%);
  --ulg-bevel-primary: inset 0 1px 0 #fff, inset 0 -18px 34px -26px rgba(120,160,225,.34);
  --ulg-bevel-pill: inset 0 1px 0 #fff, inset 0 -8px 14px -10px rgba(120,160,225,.34);
  --ulg-bevel-recessed: inset 0 1.5px 5px rgba(34,62,112,.22), 0 1px 0 rgba(255,255,255,.95);
  --ulg-shadow-float: 0 26px 44px -28px rgba(34,62,122,.62), 0 1px 3px rgba(34,62,122,.10);
  --ulg-shadow-hover: 0 30px 50px -26px rgba(34,62,122,.70), 0 2px 5px rgba(34,62,122,.12);
  --ulg-solid: #edf4fc;
  --ulg-line: rgba(70,104,164,.18);
  --ulg-rim-hi: #fff;
  --ulg-rim-mid: rgba(255,255,255,.66);
  --ulg-rim-ice: rgba(112,192,226,.62);
  --ulg-rim-rose: rgba(188,150,232,.58);
  --ulg-glint: rgba(255,255,255,.34);
}
${L} ${sur} {
  --ulg-tint:rgb(240 246 255 / .66);
  --ulg-elevation:0 14px 24px -20px rgba(34,62,122,.55);
}
${L} ${floats} {--ulg-elevation:var(--ulg-shadow-float);}
${L} [data-ultra-surface="dock"] {--ulg-tint:rgb(236 244 255 / .80);}
${L} [data-ultra-surface="modal"] {--ulg-tint:rgb(242 247 255 / .95);}
${L} ${pill} {--ulg-tint:rgb(240 246 255 / .82);--ulg-elevation:0 0 0 1px rgba(70,104,164,.22),0 8px 14px -11px rgba(34,62,122,.55);}
${L} [data-ultra-surface="recessed"] {--ulg-tint:rgb(226 236 251 / .62);--ulg-elevation:0 0 0 0 transparent;}
${L} [data-ultra-surface="indicator"] {
  --ulg-tint:rgb(255 255 255 / .92);
  --ulg-fill:linear-gradient(176deg,#fff,rgba(236,243,255,.5) 62%,rgba(222,214,252,.62));
  --ulg-bevel:inset 0 1px 0 #fff, inset 0 0 0 .5px rgba(70,104,164,.16);
  --ulg-elevation:0 5px 10px -6px rgba(34,62,122,.6);
}
${L} [data-ultra-surface="row"] {
  --ulg-fill:linear-gradient(176deg,rgba(255,255,255,.82),rgba(255,255,255,.18) 62%);
  --ulg-tint:rgb(241 247 255 / .64);
  --ulg-bevel:inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.5);
  --ulg-elevation:0 12px 20px -17px rgba(34,62,122,.55);
}
${L} [data-ultra-surface="row"]:hover {--ulg-tint:rgb(228 238 255 / .88);}
${L} [data-ultra-surface="row-rest"] {
  --ulg-fill:linear-gradient(rgba(255,255,255,0),rgba(255,255,255,0));
  --ulg-tint:rgb(188 206 236 / .42);
  --ulg-bevel:inset 0 0 0 1px rgba(70,104,164,.12);
  --ulg-elevation:0 0 0 0 transparent;
}
${L} ${sur}[data-ultra-accent] {
  --ulg-tint:#2e508e;
  --ulg-fill:linear-gradient(176deg,rgba(157,190,250,.16),rgba(157,190,250,.02) 52%,rgba(14,32,76,.26));
  --ulg-glint:rgba(255,255,255,.07);
  --ulg-bevel:inset 0 1px 0 rgba(190,212,255,.7), inset 0 -1px 0 rgba(14,32,76,.4);
  --ulg-elevation:0 14px 22px -13px rgba(34,62,132,.72);
}
${L} [data-ultra-surface="recessed"]:focus-within,
${L} #root ${sur}:focus-visible {outline-color:#345c9f !important;}
${L} [data-ulg-ripple] {background:radial-gradient(circle,rgba(74,116,190,.22),rgba(74,116,190,.07) 46%,transparent 70%);}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))) {
  ${L} ${blur}:not([data-ultra-accent]) { --ulg-tint:var(--ulg-solid); }
}
@media (prefers-reduced-transparency:reduce), (prefers-contrast:more) {
  ${L} ${sur}[data-ultra-accent] {background-color:#2e508e !important;}
}

@media (forced-colors:active) {
  ${U} ${sur} { background-color:Canvas !important; border-color:CanvasText !important; }
  ${U} ${sur}[data-ultra-accent] { background-color:ButtonFace !important; color:ButtonText !important; }
}
`;
