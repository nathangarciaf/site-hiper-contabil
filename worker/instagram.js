// Sincronização do Instagram. O token fica só no servidor e é renovado antes de vencer (60 dias).
// Importa vídeos novos e atualiza capas; nunca muda título, destaque ou "oculto" já definidos no painel.
import { sha256, cifrar, decifrar, agora, diaSP, paraBase64 } from './util.js';
import { codigoIg } from './conteudo.js';

const ler = async (env, k) => {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(k).first();
  return r ? JSON.parse(r.value) : null;
};
const gravar = (env, k, v) => env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, JSON.stringify(v)).run();
const viaFacebook = env => env.IG_MODO === 'facebook';
const versao = env => (/^v\d+\.\d+$/.test(env.IG_VERSAO || '') ? env.IG_VERSAO : 'v26.0');
const configurado = env => !!env.IG_TOKEN && (!viaFacebook(env) || /^\d+$/.test(env.IG_USER_ID || ''));

async function obterToken(env) {
  const origem = await sha256(env.IG_TOKEN);
  const salvo = await ler(env, 'ig_token');
  // se o Secret IG_TOKEN foi trocado, ele passa a valer no lugar do token renovado
  if (salvo && salvo.origem === origem) {
    try { return { token: await decifrar(env, salvo.token), origem, renovado: salvo.renovado }; } catch { /* SEGREDO trocado: volta ao Secret */ }
  }
  await gravar(env, 'ig_token', { origem, token: await cifrar(env, env.IG_TOKEN), renovado: Date.now() });
  return { token: env.IG_TOKEN, origem, renovado: Date.now() };
}

async function renovarSePreciso(env, t) {
  if (viaFacebook(env) || Date.now() - t.renovado < 7 * 864e5) return;
  const r = await fetch('https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(t.token), { signal: AbortSignal.timeout(15000) });
  const d = await r.json();
  if (!r.ok || !d.access_token) throw Error('renovação recusada');
  await gravar(env, 'ig_token', { origem: t.origem, token: await cifrar(env, d.access_token), renovado: Date.now() });
  t.token = d.access_token;
}

async function buscar(env, t, legenda) {
  const host = viaFacebook(env) ? 'graph.facebook.com' : 'graph.instagram.com';
  const dono = viaFacebook(env) ? env.IG_USER_ID : 'me';
  const midias = [];
  let after;
  for (let i = 0; i < 10; i++) {
    const u = new URL(`https://${host}/${versao(env)}/${dono}/media`);
    u.searchParams.set('fields', ['id', 'media_type', 'permalink', 'timestamp', 'thumbnail_url', 'media_url', ...(legenda ? ['caption'] : [])].join(','));
    u.searchParams.set('limit', '100');
    if (after) u.searchParams.set('after', after);
    let r, d;
    try {
      r = await fetch(u, { headers: { Authorization: `Bearer ${t.token}` }, signal: AbortSignal.timeout(15000) });
      d = await r.json();
    } catch { throw Error('Não foi possível consultar o Instagram. Tente novamente mais tarde.'); }
    if (!r.ok || d.error) {
      if (d.error?.code === 190) throw Error('A autorização do Instagram expirou ou foi revogada. Gere um novo token e atualize o IG_TOKEN.');
      if (legenda && i === 0) return buscar(env, t, false);
      throw Error('O Instagram recusou a consulta. Verifique a autorização e as permissões da conta.');
    }
    midias.push(...(d.data || []));
    after = d.paging?.next && d.paging?.cursors?.after;
    if (!after) break;
  }
  return midias;
}

const https = s => (/^https:\/\//.test(s || '') ? s : '');
function normalizar(m) {
  const data = new Date(m.timestamp), leg = String(m.caption || '').slice(0, 2000);
  const titulo = leg.trim().split('\n')[0].replace(/#\S+/g, '').trim().slice(0, 250) || `Hiper Contábil · ${diaSP(data).split('-').reverse().join('/')}`;
  return { code: codigoIg(m.permalink), url: m.permalink, titulo, leg, data: diaSP(data), capa: https(m.thumbnail_url), video: https(m.media_url) };
}

// Guarda uma cópia de cada capa que ainda não temos. Poucas por vez, para caber no limite de
// requisições de cada execução do Worker; as que faltarem entram nas próximas sincronizações.
const CAPAS_POR_VEZ = 25, CAPA_MAX = 1.5e6;
async function guardarCapas(env, itens) {
  const salvas = new Set((await env.DB.prepare('SELECT shortcode FROM capas').all()).results.map(x => x.shortcode));
  const faltam = itens.filter(m => m.capa && !salvas.has(m.code));
  let novas = 0;
  for (const m of faltam.slice(0, CAPAS_POR_VEZ)) {
    try {
      const r = await fetch(m.capa, { signal: AbortSignal.timeout(15000) });
      const tipo = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(tipo)) continue;
      const b = await r.arrayBuffer();
      if (!b.byteLength || b.byteLength > CAPA_MAX) continue;
      await env.DB.prepare('INSERT INTO capas(shortcode,tipo,dados,atualizado) VALUES(?,?,?,?) ON CONFLICT(shortcode) DO NOTHING')
        .bind(m.code, tipo, paraBase64(b), agora()).run();
      novas++;
    } catch { /* tenta de novo na próxima sincronização */ }
  }
  return { capasNovas: novas, capasPendentes: faltam.length - novas };
}

export async function sincronizar(env) {
  if (!configurado(env)) return { configurado: false, erro: 'Conecte a conta: defina o IG_TOKEN nas variáveis do Cloudflare.' };
  const est = { configurado: true, ultimaTentativa: agora() };
  const antes = (await ler(env, 'ig_estado')) || {};
  try {
    const t = await obterToken(env);
    let aviso = '';
    try { await renovarSePreciso(env, t); } catch { aviso = 'Não foi possível renovar o token agora; nova tentativa na próxima sincronização.'; }
    const itens = (await buscar(env, t, true))
      .filter(m => m.media_type === 'VIDEO' && codigoIg(m.permalink) && !Number.isNaN(Date.parse(m.timestamp))).map(normalizar);
    const total = async () => (await env.DB.prepare('SELECT count(*) n FROM videos').first()).n;
    const n0 = await total();
    // em lotes: o D1 limita o tamanho de cada parâmetro
    for (let i = 0; i < itens.length; i += 200) {
      await env.DB.prepare(`INSERT INTO videos(id,shortcode,url,title,description,date,thumbnail,media_url,featured,status,source)
        SELECT 'ig-'||json_extract(value,'$.code'), json_extract(value,'$.code'), json_extract(value,'$.url'), json_extract(value,'$.titulo'),
          json_extract(value,'$.leg'), json_extract(value,'$.data'), json_extract(value,'$.capa'), json_extract(value,'$.video'), 1, 'publicado', 'instagram'
        FROM json_each(?) WHERE true
        ON CONFLICT(shortcode) DO UPDATE SET
          thumbnail=CASE WHEN excluded.thumbnail<>'' THEN excluded.thumbnail ELSE videos.thumbnail END,
          media_url=CASE WHEN excluded.media_url<>'' THEN excluded.media_url ELSE videos.media_url END,
          date=CASE WHEN videos.date='' THEN excluded.date ELSE videos.date END`).bind(JSON.stringify(itens.slice(i, i + 200))).run();
    }
    const importados = (await total()) - n0;
    Object.assign(est, { ultimoSucesso: agora(), importados, encontrados: itens.length, ...(await guardarCapas(env, itens)), erro: aviso });
  } catch (e) {
    Object.assign(est, { ultimoSucesso: antes.ultimoSucesso || null, importados: 0, erro: e.message });
  }
  await gravar(env, 'ig_estado', est);
  return est;
}
export const estado = async env => (configurado(env) ? (await ler(env, 'ig_estado')) || { configurado: true } : { configurado: false });
