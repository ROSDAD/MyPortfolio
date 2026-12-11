// Converts the large source images in assets-src/ into web-sized WebP files in public/.
// Re-run with `npm run images` after replacing a source image.
import sharp from "sharp";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { icoToSharp } from "./ico.mjs";

const jobs = [
  // [source, output, max width, quality]
  ["assets-src/background.jpg", "public/images/desktop-bg.webp", 1920, 72],
  ["assets-src/lockscreen.jpg", "public/images/lockscreen.webp", 1920, 72],
  ["assets-src/projectBackground.png", "public/images/window-bg.webp", 1280, 50],
  ["assets-src/projects/deppy.png", "public/projects/deppy.webp", 720, 75],
  ["assets-src/projects/MIME.png", "public/projects/mime.webp", 720, 75],
  ["assets-src/projects/practo.png", "public/projects/practo.webp", 720, 75],
  ["assets-src/projects/click2cart.png", "public/projects/click2cart.webp", 720, 75],
  ["assets-src/projects/DFS.png", "public/projects/dfs.webp", 720, 75],
  ["assets-src/projects/Tweesent.png", "public/projects/tweesent.webp", 720, 75],
  ["assets-src/certifications/AZ900.png", "public/certifications/az900.webp", 360, 80],
  ["assets-src/certifications/DP900.png", "public/certifications/dp900.webp", 360, 80],
];

const kb = (n) => `${Math.round(n / 1024)} KB`;

for (const [src, out, width, quality] of jobs) {
  await mkdir(path.dirname(out), { recursive: true });
  await sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality }).toFile(out);
  const [before, after] = await Promise.all([stat(src), stat(out)]);
  console.log(`${src} (${kb(before.size)}) -> ${out} (${kb(after.size)})`);
}

// Icons: shown at 24–36 px, so 72 px covers 2x screens. Names become lowercase
// with dashes ("Contact Me.ico" -> contact-me.webp), so URLs need no escaping.
const ICON_SIZE = 72;
let iconsBefore = 0;
let iconsAfter = 0;
for (const dir of ["apps", "system", "skills"]) {
  const srcDir = path.join("assets-src/icons", dir);
  const outDir = path.join("public/icons", dir);
  await mkdir(outDir, { recursive: true });
  for (const file of await readdir(srcDir)) {
    const ext = path.extname(file).toLowerCase();
    if (ext !== ".ico" && ext !== ".png") continue;
    const src = path.join(srcDir, file);
    const out = path.join(outDir, `${path.basename(file, path.extname(file)).toLowerCase().replace(/\s+/g, "-")}.webp`);
    const buf = await readFile(src);
    const img = ext === ".ico" ? icoToSharp(buf) : sharp(buf);
    await img
      // No withoutEnlargement: a 32 px source must fill the canvas, not sit small in its middle.
      .resize(ICON_SIZE, ICON_SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 90, alphaQuality: 100 })
      .toFile(out);
    iconsBefore += buf.length;
    iconsAfter += (await stat(out)).size;
  }
}
console.log(`icons: ${kb(iconsBefore)} -> ${kb(iconsAfter)}`);
