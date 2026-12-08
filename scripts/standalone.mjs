import { readFile, writeFile } from 'node:fs/promises';

let html = await readFile('dist/index.html', 'utf8');
const script = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const stylesheet = html.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/);
if (!script || !stylesheet) throw new Error('Production assets missing. Run npm run build first.');

const js = await readFile('dist/' + script[1], 'utf8');
let css = await readFile('dist/' + stylesheet[1], 'utf8');
const match = css.match(/url\((?:["'])?(\.\/imperial-museum-[^"')]+\.webp)(?:["'])?\)/);
if (!match) throw new Error('Museum backdrop missing from the built stylesheet.');
const picture = await readFile('dist/assets/' + match[1]);
const emblem = await readFile('dist/assets/icon.svg');
css = css.replace(match[0], `url(data:image/webp;base64,${picture.toString('base64')})`);
html = html.replace(script[0], '')
  .replace(stylesheet[0], () => `<style>${css}</style>`)
  .replace(/<link[^>]+rel="(?:manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace('./assets/icon.svg', 'data:image/svg+xml;base64,' + emblem.toString('base64'))
  .replace('</body>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>\n</body>`);
await writeFile(process.argv[2] ?? 'dist/MIDNIGHT.html', html);
