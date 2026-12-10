import { readFile, writeFile } from 'node:fs/promises';

let html = await readFile('dist/index.html', 'utf8');
const script = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const stylesheet = html.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/);
if (!script || !stylesheet) throw new Error('Production assets missing. Run npm run build first.');

let js = await readFile('dist/' + script[1], 'utf8');
let css = await readFile('dist/' + stylesheet[1], 'utf8');
const backdrops = [...new Set([...css.matchAll(/url\((?:["'])?(\.\/(?:imperial-museum|helix-bank|blackwood-manor|the-hideout|royal-casino|palace-of-masks|meridian-terminal)-[^"')]+\.webp)(?:["'])?\)/g)].map(([, path]) => path))];
if (backdrops.length !== 7) throw new Error('All seven illustrations must be present in the built stylesheet.');
for (const path of backdrops) {
  const picture = await readFile('dist/assets/' + path);
  css = css.replaceAll(path, `data:image/webp;base64,${picture.toString('base64')}`);
}
for (const file of ['after-hours', 'under-glass', 'lights-out']) {
  for (const [extension, mime] of [['ogg', 'audio/ogg'], ['m4a', 'audio/mp4']]) {
    const path = `./audio/${file}.${extension}`;
    const audio = await readFile('dist/' + path);
    js = js.replaceAll(path, `data:${mime};base64,${audio.toString('base64')}`);
  }
}
const emblem = await readFile('dist/assets/icon.svg');
html = html.replace(script[0], '')
  .replace(stylesheet[0], () => `<style>${css}</style>`)
  .replace(/<link[^>]+rel="(?:manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace('./assets/icon.svg', 'data:image/svg+xml;base64,' + emblem.toString('base64'))
  .replace('</body>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>\n</body>`);
await writeFile(process.argv[2] ?? 'dist/MIDNIGHT.html', html);
