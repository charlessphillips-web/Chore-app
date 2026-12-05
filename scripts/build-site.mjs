// Puts the rotawise.org landing page in front of the exported web app.
// `expo export --platform web` writes the app to dist/ with dist/index.html as its shell.
// We rename that shell to dist/app.html (Firebase sends every other path there, so
// /privacy, /terms and old links keep working) and copy website/ over the top, so
// rotawise.org itself shows the landing page.
import { cpSync, existsSync, renameSync } from 'node:fs';

if (!existsSync('dist/index.html')) throw new Error('Run `expo export --platform web` first (dist/index.html missing).');
renameSync('dist/index.html', 'dist/app.html');
cpSync('website', 'dist', { recursive: true });
console.log('Landing page in place: dist/index.html (site), dist/app.html (web app).');
