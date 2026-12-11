// Generates public/images/recruiter-bg.svg: navy base, soft glows, a dot grid and
// two ribbons of fine flowing lines.
// Usage: node scripts/gen-recruiter-wallpaper.mjs public/images/recruiter-bg.svg
import { writeFileSync } from "node:fs";

const W = 1920, H = 1080, STEP = 24;
const f = (n) => Math.round(n * 10) / 10;

/** One ribbon: `count` lines whose waves drift slightly apart, like a twisted band. */
function ribbon({ count, baseY, spread, amp1, amp2, freq1, freq2, phase, twist, x0 = 0, x1 = W }) {
  const lines = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    let d = "";
    for (let x = x0; x <= x1; x += STEP) {
      const u = x / W;
      const y =
        baseY +
        (t - 0.5) * spread * (0.3 + 0.7 * Math.sin(Math.PI * (u * 1.2 + 0.15)) ** 2) +
        amp1 * Math.sin(2 * Math.PI * freq1 * u + phase + t * twist) +
        amp2 * Math.sin(2 * Math.PI * freq2 * u + phase * 1.7 - t * twist * 0.6);
      d += `${x === x0 ? "M" : "L"}${f(x)} ${f(y)}`;
    }
    lines.push(d);
  }
  return lines;
}

const main = ribbon({ count: 34, baseY: 640, spread: 260, amp1: 170, amp2: 55, freq1: 0.85, freq2: 2.1, phase: 0.6, twist: 1.1 });
const top = ribbon({ count: 18, baseY: 250, spread: 120, amp1: 70, amp2: 30, freq1: 1.2, freq2: 2.6, phase: 2.4, twist: 0.8, x0: 840, x1: W });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#070d1a"/><stop offset=".55" stop-color="#0f1f3d"/><stop offset="1" stop-color="#0a1428"/>
</linearGradient>
<radialGradient id="glowA" cx=".78" cy=".22" r=".55"><stop offset="0" stop-color="#2f7bff" stop-opacity=".35"/><stop offset="1" stop-color="#2f7bff" stop-opacity="0"/></radialGradient>
<radialGradient id="glowB" cx=".18" cy=".9" r=".5"><stop offset="0" stop-color="#18b5c9" stop-opacity=".18"/><stop offset="1" stop-color="#18b5c9" stop-opacity="0"/></radialGradient>
<linearGradient id="lineMain" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0">
<stop offset="0" stop-color="#5fd4ff" stop-opacity="0"/><stop offset=".25" stop-color="#5fd4ff" stop-opacity=".8"/><stop offset=".6" stop-color="#8fb4ff" stop-opacity=".85"/><stop offset="1" stop-color="#a88bff" stop-opacity=".05"/>
</linearGradient>
<linearGradient id="lineTop" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0">
<stop offset=".4" stop-color="#7aa8ff" stop-opacity="0"/><stop offset=".8" stop-color="#8fb4ff" stop-opacity=".5"/><stop offset="1" stop-color="#8fb4ff" stop-opacity=".25"/>
</linearGradient>
<pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#9fb8e6" fill-opacity=".22"/></pattern>
<radialGradient id="dotFade" cx=".12" cy=".18" r=".42"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="dotMask"><rect width="${W}" height="${H}" fill="url(#dotFade)"/></mask>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<rect width="${W}" height="${H}" fill="url(#glowA)"/>
<rect width="${W}" height="${H}" fill="url(#glowB)"/>
<rect width="${W}" height="${H}" fill="url(#dots)" mask="url(#dotMask)"/>
<g fill="none" stroke="url(#lineTop)" stroke-width="1">${top.map((d) => `<path d="${d}"/>`).join("")}</g>
<g fill="none" stroke="url(#lineMain)" stroke-width="1.2">${main.map((d) => `<path d="${d}"/>`).join("")}</g>
</svg>
`;
writeFileSync(process.argv[2], svg);
console.log(`${(svg.length / 1024).toFixed(1)} KB`);
