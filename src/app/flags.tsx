// Флаги рисуем сами: эмодзи-флаги в Windows показываются буквами «RU» и «GB».
export const FLAG_RU = (
  <svg viewBox="0 0 60 40" width="60" height="40">
    <rect width="60" height="40" fill="#fff" />
    <rect y="13.33" width="60" height="13.34" fill="#0039a6" />
    <rect y="26.67" width="60" height="13.33" fill="#d52b1e" />
  </svg>
);
export const FLAG_GB = (
  <svg viewBox="0 0 60 30" width="60" height="40" preserveAspectRatio="xMidYMid slice">
    <clipPath id="gb-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
    <rect width="60" height="30" fill="#012169" />
    <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
    <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#gb-t)" stroke="#c8102e" strokeWidth="4" />
    <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
    <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
  </svg>
);
