// Live-test av SEO-API:erna. Kör: npm run seo:verify
// Skriver aldrig ut nycklar. ENV_FILE kan peka på en annan .env-fil.
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { google } from 'googleapis';

dotenv.config({
  path: process.env.ENV_FILE || fileURLToPath(new URL('../../.env', import.meta.url)),
  quiet: true,
});

const TIMEOUT_MS = 55_000;

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} saknas i .env`);
  return value;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${body.error?.message ?? body.status_message ?? res.statusText}`);
  }
  return body;
}

async function searchConsole() {
  const siteUrl = env('GSC_SITE_URL');
  env('GOOGLE_APPLICATION_CREDENTIALS'); // GoogleAuth läser sökvägen direkt från miljön
  const auth = new google.auth.GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/webmasters.readonly'],
  });
  const gsc = google.searchconsole({ version: 'v1', auth });
  // Kontrollera just den här egendomen; kontot har även åtkomst till andra.
  const { data } = await gsc.sites.get({ siteUrl }, { timeout: TIMEOUT_MS });
  if (!data.permissionLevel || data.permissionLevel === 'siteUnverifiedUser') {
    throw new Error(`Ingen verifierad åtkomst till ${siteUrl}`);
  }
  return `${siteUrl} (${data.permissionLevel})`;
}

async function dataForSeo() {
  const token = Buffer.from(`${env('DATAFORSEO_LOGIN')}:${env('DATAFORSEO_PASSWORD')}`).toString('base64');
  // Kontoinformation, kostar inga krediter.
  const body = await fetchJson('https://api.dataforseo.com/v3/appendix/user_data', {
    headers: { Authorization: `Basic ${token}` },
  });
  const task = body.tasks?.[0];
  if (body.status_code !== 20000 || task?.status_code !== 20000) {
    throw new Error(`${task?.status_code ?? body.status_code}: ${task?.status_message ?? body.status_message}`);
  }
  const balance = task.result?.[0]?.money?.balance;
  return `Inloggad, saldo $${typeof balance === 'number' ? balance.toFixed(2) : '?'}`;
}

async function pageSpeed() {
  const url = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
  url.search = new URLSearchParams({ url: env('GSC_SITE_URL'), strategy: 'mobile', category: 'performance' });
  const body = await fetchJson(url, { headers: { 'X-Goog-Api-Key': env('GOOGLE_API_KEY') } });
  const score = body.lighthouseResult?.categories?.performance?.score;
  if (typeof score !== 'number') throw new Error('Svaret saknar prestandapoäng');
  return `Mobil prestanda ${Math.round(score * 100)}/100`;
}

async function places() {
  const body = await fetchJson('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': env('GOOGLE_API_KEY'),
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress',
    },
    body: JSON.stringify({ textQuery: 'Westerås Tai-Nui Club Västerås', languageCode: 'sv' }),
  });
  const place = body.places?.[0];
  return place ? `Träff: ${place.displayName?.text}, ${place.formattedAddress}` : 'API:et svarar, men inga träffar';
}

const checks = [
  ['Google Search Console', searchConsole],
  ['DataForSEO', dataForSeo],
  ['PageSpeed Insights', pageSpeed],
  ['Google Places API (New)', places],
];

const results = await Promise.allSettled(checks.map(([, run]) => run()));
let failed = 0;
results.forEach((result, i) => {
  const ok = result.status === 'fulfilled';
  if (!ok) failed += 1;
  // Bara meddelandet: felobjekten kan innehålla auktoriseringsuppgifter.
  const detail = ok ? result.value : String(result.reason?.message ?? 'okänt fel').slice(0, 250);
  console.log(`${ok ? '✅' : '❌'} ${checks[i][0].padEnd(24)} ${detail}`);
});
console.log(`\n${checks.length - failed}/${checks.length} tjänster OK`);
process.exitCode = failed ? 1 : 0;
