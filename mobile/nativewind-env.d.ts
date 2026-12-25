/// <reference types="nativewind/types" />

// Ambient declaration so `import './global.css'` and `*.module.css` imports
// typecheck under strict mode (NativeWind / css-interop do not ship these).
declare module '*.css';
