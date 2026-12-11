// usage: node crop.js <png> <segmentHeight> <outPrefix>  -- crops via Chrome canvas
const { chromium } = require('playwright-core');
const fs = require('fs');
const [png, segH, out] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const p = await b.newPage();
  const data = fs.readFileSync(png).toString('base64');
  const parts = await p.evaluate(async ({ data, segH }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + data; await img.decode();
    const res = []; const H = +segH;
    for (let y = 0, i = 0; y < img.height; y += H, i++) {
      const c = document.createElement('canvas'); c.width = img.width; c.height = Math.min(H, img.height - y);
      c.getContext('2d').drawImage(img, 0, y, img.width, c.height, 0, 0, img.width, c.height);
      res.push(c.toDataURL('image/png').split(',')[1]);
    }
    return res;
  }, { data, segH });
  parts.forEach((d, i) => fs.writeFileSync(`${out}_${String(i).padStart(2, '0')}.png`, Buffer.from(d, 'base64')));
  console.log(parts.length, 'parts');
  await b.close();
})();
