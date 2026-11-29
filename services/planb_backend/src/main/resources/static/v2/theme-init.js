// Apply the saved or system theme before first paint (no flash). Kept external so the CSP needs no 'unsafe-inline' script.
document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
