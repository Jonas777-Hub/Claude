// Usage: node render.js out.mp4 [fps] | node render.js --stills t1,t2,...
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
(async () => {
  const args = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(() => { window.__RENDER__ = true; });
  await page.goto('file://' + path.resolve(__dirname, 'scene.html'));
  await page.evaluate(() => window.ready);
  const grab = async () => {
    const b64 = await page.evaluate(() => document.getElementById('c').toDataURL('image/png').split(',')[1]);
    return Buffer.from(b64, 'base64');
  };
  if (args[0] === '--stills') {
    for (const t of args[1].split(',').map(Number)) {
      await page.evaluate(([t, f]) => render(t, f, 60), [t, Math.round(t * 60)]);
      require('fs').writeFileSync(path.join(args[2] || '.', `still_${t.toFixed(2)}.png`), await grab());
    }
  } else {
    const out = args[0]; const fps = Number(args[1] || 60); const N = 15 * fps;
    const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'ignore', 'inherit'] });
    for (let i = 0; i < N; i++) {
      await page.evaluate(([t, f, fps]) => render(t, f, fps), [i / fps, i, fps]);
      const buf = await grab();
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 60 === 0) console.log('frame', i, '/', N);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await browser.close();
})();
