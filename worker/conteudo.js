// Blog e vídeos: leitura pública e edição pelo painel.
import { Erro, json, agora, texto, dataValida, corpo, deBase64 } from './util.js';

export const CATEGORIAS = ['Notícias', 'Comunicados', 'Orientações'];
const capaSegura = s => !s || (s.length < 2000 && (/^https:\/\/[^\s"'<>]+$/.test(s) || /^\/(?!\/)[^\s"'<>]*$/.test(s)));
const RE_IG = /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:reel|p|tv)\/([\w-]+)\/?(?:[?#].*)?$/;
export const codigoIg = u => (typeof u === 'string' ? u.trim().match(RE_IG)?.[1] : null);

export async function publico(env) {
  const [p, v] = await env.DB.batch([
    env.DB.prepare("SELECT slug,title,category,date,summary,cover FROM posts WHERE status='publicado' ORDER BY date DESC, updated DESC LIMIT 6"),
    env.DB.prepare(`SELECT v.shortcode,v.title,v.description,v.url,v.thumbnail,v.media_url,v.date,v.featured,c.shortcode IS NOT NULL salva
      FROM videos v LEFT JOIN capas c ON c.shortcode=v.shortcode WHERE v.status='publicado' ORDER BY v.date DESC LIMIT 300`),
  ]);
  return json({
    posts: p.results.map(x => ({ slug: x.slug, titulo: x.title, categoria: x.category, data: x.date, resumo: x.summary, capa: x.cover })),
    // capa guardada no site quando existe; senão, o endereço do Instagram (que expira)
    videos: v.results.map(x => ({ titulo: x.title, descricao: x.description.slice(0, 300), url: x.url, capa: x.salva ? '/api/capa/' + encodeURIComponent(x.shortcode) : x.thumbnail, video: x.media_url, data: x.date, destaque: !!x.featured })),
  }, 200, { 'Cache-Control': 'public, max-age=60' });
}

export async function capa(env, code) {
  const c = /^[\w-]{1,60}$/.test(code) ? await env.DB.prepare('SELECT tipo,dados FROM capas WHERE shortcode=?').bind(code).first() : null;
  if (!c) throw new Erro(404, 'Capa não encontrada.');
  return new Response(deBase64(c.dados), { headers: { 'Content-Type': c.tipo, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff' } });
}

const conflito = () => new Erro(409, 'Este item foi alterado em outra aba ou por outra pessoa. Copie o seu texto, recarregue a página e tente de novo.');

export async function posts(env, req, id, conta) {
  if (req.method === 'GET') return json({ itens: (await env.DB.prepare('SELECT * FROM posts ORDER BY date DESC, updated DESC').all()).results });
  if (req.method === 'DELETE' && id) {
    const d = await corpo(req);
    const r = await env.DB.prepare("DELETE FROM posts WHERE id=? AND version=? AND status='rascunho'").bind(id, d.version | 0).run();
    if (!r.meta.changes) throw new Erro(409, 'Só é possível excluir rascunhos. Retire a publicação do ar antes, ou recarregue a página.');
    return json({ ok: true });
  }
  if (req.method !== 'PUT' || !id || id.length > 60) throw new Erro(405, 'Operação não permitida.');
  const d = await corpo(req);
  const p = {
    title: texto(d.title, 250, 'o título'), slug: texto(d.slug, 200, 'o endereço'), category: texto(d.category, 40, 'a categoria'),
    date: texto(d.date, 10, 'a data', false), summary: texto(d.summary, 2000, 'o resumo', false), body: texto(d.body, 100000, 'o texto', false),
    cover: texto(d.cover, 2000, 'a capa', false), status: d.status,
  };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug)) throw new Erro(400, 'O endereço aceita letras minúsculas sem acento, números e hífens.');
  if (!CATEGORIAS.includes(p.category) || !['publicado', 'rascunho'].includes(p.status)) throw new Erro(400, 'Categoria ou situação inválida.');
  if (!capaSegura(p.cover)) throw new Erro(400, 'A capa precisa ser um endereço https:// ou um caminho do site, como /assets/img/foto.jpg.');
  if (p.date && !dataValida(p.date)) throw new Erro(400, 'Data inválida.');
  if (p.status === 'publicado' && (!p.summary || !p.body || !p.date)) throw new Erro(400, 'Para publicar, preencha o resumo, o texto e a data.');
  if (await env.DB.prepare('SELECT 1 FROM posts WHERE slug=? AND id<>?').bind(p.slug, id).first()) throw new Erro(409, 'Este endereço já pertence a outra publicação.');
  const valores = [p.slug, p.title, p.category, p.date, p.summary, p.body, p.cover, p.status, agora(), conta.name, id];
  const r = d.version
    ? await env.DB.prepare('UPDATE posts SET slug=?,title=?,category=?,date=?,summary=?,body=?,cover=?,status=?,updated=?,author=?,version=version+1 WHERE id=? AND version=? RETURNING *').bind(...valores, d.version | 0).first()
    : await env.DB.prepare('INSERT INTO posts(slug,title,category,date,summary,body,cover,status,updated,author,id) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING *').bind(...valores).first();
  if (!r) throw conflito();
  return json(r);
}

function validarVideo(d) {
  const v = {
    title: texto(d.title, 250, 'o título'), description: texto(d.description, 2000, 'o resumo', false),
    date: texto(d.date, 10, 'a data', false), featured: d.featured ? 1 : 0, status: d.status,
  };
  if (!['publicado', 'oculto'].includes(v.status)) throw new Erro(400, 'Situação inválida.');
  if (v.date && !dataValida(v.date)) throw new Erro(400, 'Data inválida.');
  return v;
}

export async function videos(env, req, id) {
  if (req.method === 'GET') return json({ itens: (await env.DB.prepare('SELECT id,url,title,description,date,thumbnail,featured,status,source,version FROM videos ORDER BY date DESC').all()).results });
  if (!id) {
    if (req.method !== 'POST') throw new Erro(405, 'Operação não permitida.');
    const d = await corpo(req), code = codigoIg(d.url), v = validarVideo(d);
    if (!code) throw new Erro(400, 'Use o link público de um Reel ou publicação do Instagram.');
    const r = await env.DB.prepare('INSERT INTO videos(id,shortcode,url,title,description,date,featured,status) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(shortcode) DO NOTHING RETURNING id')
      .bind('ig-' + code, code, `https://www.instagram.com/reel/${code}/`, v.title, v.description, v.date, v.featured, v.status).first();
    if (!r) throw new Erro(409, 'Este vídeo já está cadastrado.');
    return json(r, 201);
  }
  if (req.method !== 'PUT') throw new Erro(405, 'Operação não permitida.');
  const d = await corpo(req), v = validarVideo(d);
  const r = await env.DB.prepare('UPDATE videos SET title=?,description=?,date=?,featured=?,status=?,version=version+1 WHERE id=? AND version=? RETURNING id,version')
    .bind(v.title, v.description, v.date, v.featured, v.status, id, d.version | 0).first();
  if (!r) throw conflito();
  return json(r);
}
