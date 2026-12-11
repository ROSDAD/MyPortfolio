// Minimal .ico decoder: returns the largest image in the file as something
// sharp can read. Handles the two formats used in this repo: embedded PNG and
// 32-bit BGRA bitmaps (with or without a real alpha channel).
import sharp from "sharp";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function icoToSharp(buf) {
  if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) throw new Error("not an .ico file");
  const count = buf.readUInt16LE(4);
  let best;
  for (let i = 0; i < count; i++) {
    const o = 6 + i * 16;
    const entry = { w: buf[o] || 256, bpp: buf.readUInt16LE(o + 6), size: buf.readUInt32LE(o + 8), offset: buf.readUInt32LE(o + 12) };
    if (!best || entry.w > best.w || (entry.w === best.w && entry.bpp > best.bpp)) best = entry;
  }
  const data = buf.subarray(best.offset, best.offset + best.size);
  if (data.subarray(0, 8).equals(PNG_SIGNATURE)) return sharp(data);

  // BITMAPINFOHEADER, then bottom-up BGRA rows, then a 1-bit AND mask.
  const width = data.readInt32LE(4);
  const height = data.readInt32LE(8) / 2; // height covers image + mask
  const bpp = data.readUInt16LE(14);
  if (bpp !== 32) throw new Error(`unsupported ${bpp}-bit icon`);
  const pixels = data.subarray(data.readUInt32LE(0));
  const maskStride = Math.ceil(width / 32) * 4;
  const mask = pixels.subarray(width * height * 4);
  let hasAlpha = false;
  for (let i = 3; i < width * height * 4; i += 4) if (pixels[i] !== 0) { hasAlpha = true; break; }

  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const src = (height - 1 - y) * width * 4; // bottom-up
    for (let x = 0; x < width; x++) {
      const s = src + x * 4;
      const d = (y * width + x) * 4;
      rgba[d] = pixels[s + 2];
      rgba[d + 1] = pixels[s + 1];
      rgba[d + 2] = pixels[s];
      if (hasAlpha) rgba[d + 3] = pixels[s + 3];
      else {
        const bit = mask[(height - 1 - y) * maskStride + (x >> 3)] & (0x80 >> (x & 7));
        rgba[d + 3] = bit ? 0 : 255;
      }
    }
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } });
}
