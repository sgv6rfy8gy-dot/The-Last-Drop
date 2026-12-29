// Lets the hosted web version work offline once it has been opened. Not used inside the iPhone app or the single-file build.
if ('serviceWorker' in navigator && !window.Capacitor && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
