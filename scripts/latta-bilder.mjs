/**
 * Gör lätta AVIF- och WebP-kopior av bilderna som sidorna använder.
 * Originalen i public/ läses bara, de ändras eller raderas aldrig.
 *
 * Kör: npm run latta-bilder   (bara nya eller ändrade bilder görs om)
 * Kopiorna hamnar i public/bilder/ och listan i src/data/latta-bilder.json,
 * som komponenten src/components/Bild.astro läser.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import sharp from 'sharp';

sharp.concurrency(2);
const PUBLIC = 'public';
const UT = 'public/bilder';
const LISTA = 'src/data/latta-bilder.json';

// Vad varje bildgrupp behöver. "max" begränsar längsta sidan på den största kopian.
const GRUPPER = [
	{ test: /^\/(aktuellt-tavling-images|Skannade bilder|Historiska-bilder)/, avif: [400, 640], max: 1600, webp: 640 },
	{ test: /^\/träningsschema\//, avif: [640, 1000], max: 1800, webp: 1000, dokument: true },
	{ test: /^\/hero\//, avif: [640, 1200], max: 1920, webp: 1200 },
	{ test: /./, avif: [400, 640, 1000], max: 1600, webp: 1000 },
];

const slug = (s) =>
	s.toLowerCase().replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/\.(jpe?g|png)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Hitta bilderna som används i koden
const kod = ['src/pages', 'src/components']
	.flatMap((d) => readdirSync(d, { recursive: true }).filter((f) => f.endsWith('.astro')).map((f) => readFileSync(`${d}/${f}`, 'utf8')))
	.concat(readFileSync('src/data/sanda-arkiv.ts', 'utf8'))
	.join('\n');
const bilder = [...new Set([...kod.matchAll(/["'](\/[^"'\n]+\.(?:jpe?g|png))["']/gi)].map((m) => m[1]))].filter((b) => !b.startsWith('/bilder/') && existsSync(PUBLIC + b));

mkdirSync(UT, { recursive: true });
const lista = {};
const klara = new Map(); // samma innehåll = samma kopior
const ko = [];
for (const src of bilder) {
	const buf = readFileSync(PUBLIC + src);
	const hash = createHash('sha256').update(buf).digest('hex').slice(0, 8);
	if (!klara.has(hash)) {
		klara.set(hash, {});
		ko.push({ src, hash });
	}
	lista[src] = klara.get(hash);
}

async function gor({ src, hash }) {
	const g = GRUPPER.find((x) => x.test.test(src));
	// failOn none: visa även bilder med små filfel, precis som webbläsaren gör
	const bild = () => sharp(PUBLIC + src, { failOn: 'none' }).rotate();
	const m = await sharp(PUBLIC + src, { failOn: 'none' }).metadata();
	const [b, h] = (m.orientation ?? 1) >= 5 ? [m.height, m.width] : [m.width, m.height];
	const skala = Math.min(1, g.max / Math.max(b, h));
	const storst = Math.round(b * skala);
	const bredder = [...g.avif.filter((w) => w < storst), storst];
	const namn = `${slug(basename(src, extname(src)))}-${hash}`;
	const avif = [];
	for (const w of bredder) {
		const fil = `/bilder/${namn}-${w}.avif`;
		if (!existsSync(PUBLIC + fil))
			await bild().resize({ width: w }).avif(g.dokument ? { quality: 60, effort: 4 } : { quality: 50, effort: 4, chromaSubsampling: '4:2:0' }).toFile(PUBLIC + fil);
		avif.push([fil, w]);
	}
	const ww = Math.min(g.webp, storst);
	const webp = `/bilder/${namn}-${ww}.webp`;
	if (!existsSync(PUBLIC + webp)) await bild().resize({ width: ww }).webp({ quality: 78 }).toFile(PUBLIC + webp);
	Object.assign(klara.get(hash), { avif, webp, bredd: b, hojd: h });
}

const fel = [];
let n = 0;
await Promise.all(
	Array.from({ length: 4 }, async () => {
		for (let x; (x = ko.shift()); ) {
			try {
				await gor(x);
			} catch (e) {
				fel.push(`${x.src}: ${e.message}`);
			}
			if (++n % 50 === 0) console.log(`${n} klara`);
		}
	}),
);

// Loggan (2 MB SVG) och favicon som små bilder
const logga = sharp(`${PUBLIC}/logo.svg`);
await logga.clone().resize({ width: 320 }).avif({ quality: 60 }).toFile(`${UT}/logga-320.avif`);
await logga.clone().resize({ width: 320 }).webp({ quality: 85 }).toFile(`${UT}/logga-320.webp`);
await logga.clone().resize({ width: 192, height: 192, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ palette: true }).toFile(`${UT}/favicon-192.png`);
lista['/logo.svg'] = { avif: [['/bilder/logga-320.avif', 320]], webp: '/bilder/logga-320.webp', bredd: 1080, hojd: 607 };

if (fel.length) {
	console.error(`FEL på ${fel.length} bilder:\n${fel.join('\n')}`);
	process.exitCode = 1;
}
writeFileSync(LISTA, `${JSON.stringify(lista, null, '\t')}\n`);
console.log(`${bilder.length} bilder i koden, ${klara.size} unika, ${fel.length} fel`);
