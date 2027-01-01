import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';

// Téléchargement d'une page web donnée par un utilisateur, sans permettre d'atteindre
// le réseau interne du serveur (SSRF) :
// - http/https seulement, ports 80/443, pas d'identifiants dans l'adresse ;
// - chaque adresse IP résolue est vérifiée, et la connexion se fait sur cette adresse vérifiée
//   (lookup personnalisé : pas de « DNS rebinding » entre la vérification et la connexion) ;
// - redirections suivies à la main (3 au plus), chacune revérifiée ;
// - délai total, taille maximale (après décompression) et type HTML obligatoires.

export class FetchError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const blocked = new net.BlockList();
for (const [addr, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(addr, prefix, 'ipv4');
for (const [addr, prefix] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64],
  ['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8],
]) blocked.addSubnet(addr, prefix, 'ipv6');

// IPv6 « ::ffff:a.b.c.d » (IPv4 encapsulée) → adresse IPv4, sinon null.
function mappedIPv4(ip) {
  const lower = ip.toLowerCase();
  const dotted = lower.match(/^(?:0*:)*:?ffff:(\d+\.\d+\.\d+\.\d+)$/) || lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return dotted[1];
  const hex = lower.match(/^(?:0*:)*:?ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/) || lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex) {
    const a = parseInt(hex[1], 16);
    const b = parseInt(hex[2], 16);
    return `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`;
  }
  return null;
}

/** Vrai si l'adresse IP est publique (ni privée, ni locale, ni réservée). */
export function isPublicAddress(ip) {
  const family = net.isIP(ip);
  if (!family) return false;
  if (family === 6) {
    const v4 = mappedIPv4(ip);
    if (v4) return isPublicAddress(v4);
  }
  return !blocked.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}

/** Vérifie la forme de l'adresse ; renvoie l'URL analysée. */
export function checkUrl(raw) {
  let url;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new FetchError('Adresse invalide');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new FetchError('Seules les adresses http et https sont acceptées');
  if (url.username || url.password) throw new FetchError('Adresse invalide');
  if (url.port && !['80', '443'].includes(url.port)) throw new FetchError('Port non autorisé');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new FetchError('Cette adresse n’est pas autorisée');
  }
  if (net.isIP(host) && !isPublicAddress(host)) throw new FetchError('Cette adresse n’est pas autorisée');
  return url;
}

/** lookup pour http(s).request : ne renvoie qu'une adresse publique vérifiée. */
export function safeLookup(hostname, options, callback) {
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(new FetchError('Site introuvable'));
    const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: net.isIP(addresses) }];
    if (!list.length || list.some((a) => !isPublicAddress(a.address))) {
      return callback(new FetchError('Cette adresse n’est pas autorisée'));
    }
    if (options && options.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}

const HTML_TYPES = ['text/html', 'application/xhtml+xml'];

function requestOnce(url, { signal, maxBytes }) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request(
      url,
      {
        method: 'GET',
        lookup: safeLookup,
        signal,
        headers: {
          'User-Agent': 'CookRoute/1.0 (import de recette)',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Encoding': 'gzip, deflate, br',
          'Accept-Language': 'fr-CA,fr;q=0.9,en;q=0.5',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve({ redirect: res.headers.location });
        }
        if (status < 200 || status >= 300) {
          res.resume();
          return reject(new FetchError(`Le site a répondu ${status}`, 422));
        }
        const type = String(res.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        if (!HTML_TYPES.includes(type)) {
          res.resume();
          return reject(new FetchError('Cette adresse ne mène pas à une page web', 422));
        }
        const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
        let stream = res;
        if (encoding === 'gzip' || encoding === 'x-gzip') stream = res.pipe(zlib.createGunzip());
        else if (encoding === 'deflate') stream = res.pipe(zlib.createInflate());
        else if (encoding === 'br') stream = res.pipe(zlib.createBrotliDecompress());
        const chunks = [];
        let size = 0;
        stream.on('data', (chunk) => {
          size += chunk.length;
          if (size > maxBytes) {
            req.destroy();
            stream.destroy();
            reject(new FetchError('La page est trop lourde', 422));
            return;
          }
          chunks.push(chunk);
        });
        stream.on('end', () => resolve({ body: Buffer.concat(chunks).toString('utf8'), url: url.href }));
        stream.on('error', () => reject(new FetchError('Page illisible', 422)));
      },
    );
    req.on('error', (err) => {
      if (err instanceof FetchError) return reject(err);
      if (err.name === 'AbortError') return reject(new FetchError('Le site met trop de temps à répondre', 422));
      return reject(new FetchError('Impossible de joindre ce site', 422));
    });
    req.end();
  });
}

/** Télécharge une page HTML publique. Renvoie { body, url } (url finale après redirections). */
export async function fetchPublicHtml(raw, { timeoutMs = 8000, maxBytes = 2 * 1024 * 1024, maxRedirects = 3 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let url = checkUrl(raw);
    for (let i = 0; i <= maxRedirects; i += 1) {
      const result = await requestOnce(url, { signal: controller.signal, maxBytes });
      if (!result.redirect) return result;
      url = checkUrl(new URL(result.redirect, url).href);
    }
    throw new FetchError('Trop de redirections', 422);
  } finally {
    clearTimeout(timer);
  }
}
