import { readFile, writeFile } from 'node:fs/promises';

let html = await readFile('dist/index.html', 'utf8');
const script = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const stylesheet = html.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/);
if (!script || !stylesheet) throw new Error('Production assets missing. Run npm run build first.');

const js = await readFile('dist/' + script[1], 'utf8');
let css = await readFile('dist/' + stylesheet[1], 'utf8');
const backdrops = [...css.matchAll(/url\((?:["'])?(\.\/(?:imperial-museum|helix-bank|blackwood-manor|the-hideout|royal-casino|palace-of-masks)-[^"')]+\.webp)(?:["'])?\)/g)];
if (backdrops.length !== 6) throw new Error('All six illustrations must be present in the built stylesheet.');
for (const [url, path] of backdrops) {
  const picture = await readFile('dist/assets/' + path);
  css = css.replace(url, `url(data:image/webp;base64,${picture.toString('base64')})`);
}
const emblem = await readFile('dist/assets/icon.svg');
html = html.replace(script[0], '')
  .replace(stylesheet[0], () => `<style>${css}</style>`)
  .replace(/<link[^>]+rel="(?:manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace('./assets/icon.svg', 'data:image/svg+xml;base64,' + emblem.toString('base64'))
  .replace('</body>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>\n</body>`);
await writeFile(process.argv[2] ?? 'dist/MIDNIGHT.html', html);
