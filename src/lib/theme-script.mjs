// Applies a saved light/dark override before first paint. No saved value = follow the system.
// Inlined into <head> by Layout.astro; astro.config.mjs hashes this exact text for the CSP,
// so edit it here only.
export const themeScript = `try{document.querySelector('meta[name="color-scheme"]').content=localStorage.getItem('color-scheme')||'light dark'}catch(e){}`;
