// Google Analytics med samtycke. Läggs in på alla sidor från astro.config.mjs.
// Inget hämtas från Google förrän besökaren har tryckt på "Godkänn".
const MAT_ID = 'G-ZZNL52XD2P';
const LIVE = ['kungfu.nu', 'www.kungfu.nu'];
const COOKIESIDA = '/cookies';
const NYCKEL = 'cookieval';
const ETT_AR = 365 * 24 * 60 * 60 * 1000;

function lasVal() {
  try {
    const sparat = JSON.parse(localStorage.getItem(NYCKEL) || 'null');
    if (!sparat || Date.now() - sparat.tid > ETT_AR) return null;
    return sparat.val === 'ja' || sparat.val === 'nej' ? sparat.val : null;
  } catch {
    return null;
  }
}

function sparaVal(val) {
  try {
    localStorage.setItem(NYCKEL, JSON.stringify({ val, tid: Date.now() }));
  } catch {
    // Blockerad lagring: rutan visas igen vid nästa besök.
  }
}

let startad = false;
function startaStatistik() {
  // Testversioner och lokala byggen ska inte blandas in i statistiken.
  if (startad || !LIVE.includes(location.hostname)) return;
  startad = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  window.gtag('js', new Date());
  window.gtag('config', MAT_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const skript = document.createElement('script');
  skript.async = true;
  skript.src = 'https://www.googletagmanager.com/gtag/js?id=' + MAT_ID;
  document.head.appendChild(skript);
}

function stoppaStatistik() {
  window['ga-disable-' + MAT_ID] = true;
  for (const kaka of document.cookie.split(';')) {
    const namn = kaka.split('=')[0].trim();
    if (!/^_ga(_|$)/.test(namn)) continue;
    for (const doman of ['', '; domain=.kungfu.nu', '; domain=.www.kungfu.nu']) {
      document.cookie = namn + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + doman;
    }
  }
}

const CSS = `
#cookieval{position:fixed;z-index:9999;left:16px;right:16px;bottom:16px;max-width:440px;box-sizing:border-box;padding:18px 20px;background:#1a1a1a;color:#ffffff;border:1px solid #555;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.25);font-size:15px;line-height:1.5;text-align:left}
#cookieval p{margin:0 0 14px;color:inherit;font-size:inherit}
#cookieval a{color:inherit;text-decoration:underline}
#cookieval div{display:flex;gap:10px}
#cookieval button{flex:1;min-height:44px;padding:10px 14px;border:1px solid #ffffff;border-radius:8px;background:#ffffff;color:#000000;font:inherit;font-weight:600;cursor:pointer}
#cookieval button:focus-visible,#cookieval a:focus-visible{outline:3px solid #f87171;outline-offset:2px}
`;

function visaRuta() {
  if (document.getElementById('cookieval')) return;
  const stil = document.createElement('style');
  stil.textContent = CSS;
  const ruta = document.createElement('section');
  ruta.id = 'cookieval';
  ruta.setAttribute('aria-label', 'Cookies');
  const engelska = document.documentElement.lang === 'en';
  ruta.innerHTML = engelska
    ? '<p>May we use Google Analytics cookies to see how the site is used? ' +
    '<a href="' + COOKIESIDA + '">More about cookies (in Swedish)</a></p>' +
    '<div><button type="button" data-val="nej">Decline</button>' +
    '<button type="button" data-val="ja">Accept</button></div>'
    : '<p>Får vi använda cookies från Google Analytics för att se hur sidan används? ' +
    '<a href="' + COOKIESIDA + '">Läs mer om cookies</a></p>' +
    '<div><button type="button" data-val="nej">Neka</button>' +
    '<button type="button" data-val="ja">Godkänn</button></div>';
  ruta.addEventListener('click', (e) => {
    const knapp = e.target.closest('button');
    if (!knapp) return;
    sparaVal(knapp.dataset.val);
    ruta.remove();
    stil.remove();
    if (knapp.dataset.val === 'ja') startaStatistik();
    else stoppaStatistik();
  });
  document.head.appendChild(stil);
  document.body.appendChild(ruta);
}

// Knappen "Ändra cookieval" på cookiesidan.
document.querySelectorAll('[data-andra-cookieval]').forEach((knapp) => {
  knapp.addEventListener('click', visaRuta);
});

const val = lasVal();
if (val === 'ja') startaStatistik();
else if (val === null) visaRuta();
