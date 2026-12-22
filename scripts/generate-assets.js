/**
 * Generates TutorHub icon and splash PNG assets with no image libraries.
 * Usage: node scripts/generate-assets.js
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const NAVY = [30, 58, 138];
const NAVY_DARK = [23, 43, 107];
const GOLD = [245, 158, 11];
const WHITE = [255, 255, 255];

function pointInPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const CAP_TOP = [
  [0.5, 0.24],
  [0.84, 0.38],
  [0.5, 0.52],
  [0.16, 0.38],
];

const CAP_BASE = [
  [0.29, 0.42],
  [0.71, 0.42],
  [0.655, 0.64],
  [0.6, 0.69],
  [0.4, 0.69],
  [0.345, 0.64],
];

/** Returns [r,g,b,a] for emblem-local coordinates (x,y in 0..1), or null. */
function emblemColor(x, y) {
  // Tassel: vertical gold cord with a round bead.
  const dx = x - 0.735;
  if (Math.abs(dx) < 0.014 && y >= 0.38 && y <= 0.6) return GOLD;
  const bead = Math.hypot(x - 0.735, y - 0.635);
  if (bead < 0.036) return GOLD;

  // Mortarboard base.
  if (pointInPolygon(x, y, CAP_BASE)) {
    if (y > 0.47 && y < 0.505) return GOLD;
    return WHITE;
  }

  // Mortarboard top diamond.
  if (pointInPolygon(x, y, CAP_TOP)) return WHITE;

  return null;
}

function renderIcon(size, { background, emblemScale }) {
  const pixels = Buffer.alloc(size * size * 4);
  const samples = 4;
  const offset = (1 - emblemScale) / 2;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const fx = (px + (sx + 0.5) / samples) / size;
          const fy = (py + (sy + 0.5) / samples) / size;

          let color = [0, 0, 0];
          let alpha = 0;

          if (background === 'gradient') {
            const t = Math.min(Math.max((fx + fy) / 2, 0), 1);
            color = [
              NAVY[0] + (NAVY_DARK[0] - NAVY[0]) * t,
              NAVY[1] + (NAVY_DARK[1] - NAVY[1]) * t,
              NAVY[2] + (NAVY_DARK[2] - NAVY[2]) * t,
            ];
            alpha = 1;
          } else if (background === 'solid') {
            color = [...NAVY];
            alpha = 1;
          }

          if (emblemScale > 0) {
            const ex = (fx - offset) / emblemScale;
            const ey = (fy - offset) / emblemScale;
            if (ex >= 0 && ex <= 1 && ey >= 0 && ey <= 1) {
              const emblem = emblemColor(ex, ey);
              if (emblem) {
                color = emblem;
                alpha = 1;
              }
            }
          }

          r += color[0];
          g += color[1];
          b += color[2];
          a += alpha;
        }
      }

      const total = samples * samples;
      const idx = (py * size + px) * 4;
      const alphaAvg = a / total;
      if (alphaAvg > 0) {
        pixels[idx] = Math.round(r / total);
        pixels[idx + 1] = Math.round(g / total);
        pixels[idx + 2] = Math.round(b / total);
        pixels[idx + 3] = Math.round(alphaAvg * 255);
      } else {
        pixels[idx] = 0;
        pixels[idx + 1] = 0;
        pixels[idx + 2] = 0;
        pixels[idx + 3] = 0;
      }
    }
  }

  return encodePng(size, size, pixels);
}

function renderMonochrome(size) {
  // White emblem on transparent background (Android themed icon).
  const pixels = Buffer.alloc(size * size * 4);
  const samples = 4;
  const scale = 0.62;
  const offset = (1 - scale) / 2;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let hits = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const fx = (px + (sx + 0.5) / samples) / size;
          const fy = (py + (sy + 0.5) / samples) / size;
          const ex = (fx - offset) / scale;
          const ey = (fy - offset) / scale;
          if (ex >= 0 && ex <= 1 && ey >= 0 && ey <= 1 && emblemColor(ex, ey)) hits += 1;
        }
      }
      const idx = (py * size + px) * 4;
      pixels[idx] = 255;
      pixels[idx + 1] = 255;
      pixels[idx + 2] = 255;
      pixels[idx + 3] = Math.round((hits / (samples * samples)) * 255);
    }
  }
  return encodePng(size, size, pixels);
}

// ---- Minimal PNG encoder ----
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function main() {
  const assetsDir = path.join(__dirname, '..', 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  const outputs = [
    ['icon.png', () => renderIcon(1024, { background: 'gradient', emblemScale: 0.78 })],
    ['android-icon-foreground.png', () => renderIcon(1024, { background: 'transparent', emblemScale: 0.62 })],
    ['android-icon-background.png', () => renderIcon(1024, { background: 'solid', emblemScale: 0 })],
    ['android-icon-monochrome.png', () => renderMonochrome(1024)],
    ['splash-icon.png', () => renderIcon(512, { background: 'transparent', emblemScale: 0.9 })],
    ['favicon.png', () => renderIcon(48, { background: 'gradient', emblemScale: 0.8 })],
  ];

  for (const [name, make] of outputs) {
    const file = path.join(assetsDir, name);
    fs.writeFileSync(file, make());
    console.log(`wrote assets/${name}`);
  }
}

main();
