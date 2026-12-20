// Sitemap för sökmotorer. Nya sidor i src/pages/ kommer med automatiskt.
export const GET = ({ site }) => {
	const sidor = Object.keys(import.meta.glob('./**/*.astro'))
		.map((fil) => fil.slice(2, -'.astro'.length))
		.map((namn) => (namn === 'index' ? '' : namn))
		.sort();
	const rader = sidor.map((sida) => `\t<url><loc>${new URL(sida, site).href}</loc></url>`);
	const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rader.join('\n')}\n</urlset>\n`;
	return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
