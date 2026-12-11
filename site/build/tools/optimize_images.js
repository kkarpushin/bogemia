// usage: node optimize_images.js <rawDir> <outDir> <manifest.json>
// Makes responsive WebP variants (640/1080/1920 + capped original) for heavy raster images,
// using headless Chrome's canvas encoder. Small images are copied as-is.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const [rawDir, outDir, manifestPath] = process.argv.slice(2);
const WIDTHS = [640, 1080, 1920];
const MIN_BYTES = 60 * 1024;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const page = await browser.newPage();
  const manifest = {};
  for (const file of walk(rawDir)) {
    const rel = path.relative(rawDir, file);
    const ext = path.extname(file).toLowerCase();
    const size = fs.statSync(file).size;
    const isRaster = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
    if (!isRaster || size < MIN_BYTES) {
      const dst = path.join(outDir, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(file, dst);
      manifest[rel] = { copy: rel, bytes: size };
      continue;
    }
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const dataUrl = `data:${mime};base64,` + fs.readFileSync(file).toString('base64');
    const res = await page.evaluate(async ({ dataUrl, widths }) => {
      const img = new Image(); img.src = dataUrl; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight;
      const targets = widths.filter(w => w < W);
      targets.push(Math.min(W, 2560));
      const uniq = [...new Set(targets)].sort((a, b) => a - b);
      const out = [];
      for (const w of uniq) {
        const h = Math.round(H * w / W);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        const blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.8));
        const buf = new Uint8Array(await blob.arrayBuffer());
        let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        out.push({ w, h, b64: btoa(bin) });
      }
      return { W, H, out };
    }, { dataUrl, widths: WIDTHS });
    const base = rel.replace(/\.[^.]+$/, '');
    const variants = [];
    for (const v of res.out) {
      const vrel = `${base}-${v.w}.webp`;
      const dst = path.join(outDir, vrel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, Buffer.from(v.b64, 'base64'));
      variants.push([v.w, vrel, fs.statSync(dst).size]);
    }
    manifest[rel] = { width: res.W, height: res.H, bytes: size, variants };
    console.log(rel, `${res.W}x${res.H}`, Math.round(size / 1024) + 'KB ->', variants.map(v => `${v[0]}w:${Math.round(v[2] / 1024)}KB`).join(' '));
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
