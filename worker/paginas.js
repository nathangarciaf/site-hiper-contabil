// Páginas do blog montadas no servidor (para aparecerem no Google) e mapa do site.
import { esc } from './util.js';
import { CATEGORIAS } from './conteudo.js';

const SITE = 'https://www.hipercontabil.com.br';
const dataBR = d => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : '');
const absoluta = u => (u.startsWith('/') ? SITE + u : u);

async function modelo(env, req, caminho) {
  const r = await env.ASSETS.fetch(new Request(new URL(caminho, req.url), { method: 'GET' }));
  return { html: await r.text(), headers: new Headers(r.headers) };
}
function responder(m, html, status = 200, cache = 'public, max-age=60') {
  const h = new Headers(m.headers);
  for (const k of ['etag', 'content-length', 'content-encoding', 'last-modified']) h.delete(k);
  h.set('Content-Type', 'text/html; charset=utf-8');
  h.set('Cache-Control', cache);
  return new Response(html, { status, headers: h });
}
// troca o texto entre <!--nome--> e <!--/nome-->; função evita que "$" no texto seja interpretado
const trocar = (html, nome, novo) => html.replace(new RegExp(`<!--${nome}-->[\\s\\S]*?<!--/${nome}-->`), () => novo);

// Texto simples: parágrafos, "## título", "- item" e links. HTML digitado aparece como texto.
export function formatar(corpo) {
  const linha = s => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  return corpo.replace(/\r\n/g, '\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const ls = b.split('\n');
    if (ls.every(l => /^\s*[-•]\s+/.test(l))) return '<ul>' + ls.map(l => `<li>${linha(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('') + '</ul>';
    if (/^##\s+/.test(ls[0])) return `<h2>${linha(ls[0].replace(/^##\s+/, ''))}</h2>` + (ls.length > 1 ? `<p>${ls.slice(1).map(linha).join('<br>')}</p>` : '');
    return `<p>${ls.map(linha).join('<br>')}</p>`;
  }).join('\n');
}

const cartao = p => `<article class="post-card" data-categoria="${esc(p.category)}" data-busca="${esc((p.title + ' ' + p.summary + ' ' + p.body).slice(0, 4000))}">${p.cover ? `<img src="${esc(p.cover)}" alt="" loading="lazy">` : ''}<div><div class="post-meta"><span class="tag">${esc(p.category)}</span><time datetime="${esc(p.date)}">${dataBR(p.date)}</time></div><h3><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h3><p>${esc(p.summary)}</p><a class="link-seta" href="/blog/${esc(p.slug)}">Ler publicação</a></div></article>`;

export async function blog(env, req) {
  const m = await modelo(env, req, '/blog');
  const ps = (await env.DB.prepare("SELECT * FROM posts WHERE status='publicado' ORDER BY date DESC, updated DESC LIMIT 200").all()).results;
  let h = trocar(m.html, 'POSTS', ps.map(cartao).join('\n'));
  h = trocar(h, 'CATEGORIAS', ['Todas', ...CATEGORIAS].map((c, i) => `<button type="button" class="filtro" aria-pressed="${i === 0}">${c}</button>`).join(''));
  if (!ps.length) h = h.replace('id="blog-vazio" hidden', 'id="blog-vazio"');
  return responder(m, h);
}

export async function artigo(env, req, slug) {
  const p = await env.DB.prepare("SELECT * FROM posts WHERE slug=? AND status='publicado'").bind(slug).first();
  if (!p) return naoEncontrada(env, req);
  const m = await modelo(env, req, '/blog'), url = `${SITE}/blog/${p.slug}`, resumo = p.summary.slice(0, 300);
  const imagem = p.cover ? absoluta(p.cover) : `${SITE}/assets/img/logo-hiper.png`;
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: resumo, datePublished: p.date, dateModified: (p.updated || p.date).slice(0, 10), image: imagem, mainEntityOfPage: url, author: { '@type': 'Organization', name: 'Hiper Contábil' } }).replace(/</g, '\\u003c');
  let h = trocar(m.html, 'META', `<title>${esc(p.title)} | Hiper Contábil</title>
<meta name="description" content="${esc(resumo)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(resumo)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(imagem)}">
<script type="application/ld+json">${ld}</script>`);
  h = trocar(h, 'CONTEUDO', `<section class="secao"><div class="wrap"><article class="artigo">
<nav class="trilha" aria-label="Trilha"><a href="/">Início</a><span>/</span><a href="/blog">Blog</a><span>/</span><span>${esc(p.title)}</span></nav>
<div class="post-meta"><span class="tag">${esc(p.category)}</span><time datetime="${esc(p.date)}">${dataBR(p.date)}</time></div>
<h1>${esc(p.title)}</h1><p class="lead">${esc(p.summary)}</p>
${p.cover ? `<img src="${esc(p.cover)}" alt="">` : ''}
<div class="artigo-corpo">${formatar(p.body)}</div>
<div class="acoes" style="margin-top:36px"><a class="btn btn-contorno" href="/blog">Todas as publicações</a><a class="btn btn-wa" href="/contato">Fale com a Hiper</a></div>
</article></div></section>`);
  return responder(m, h);
}

export async function naoEncontrada(env, req) {
  const m = await modelo(env, req, '/404');
  return responder(m, m.html, 404, 'no-store');
}

export async function mapa(env, req) {
  const m = await modelo(env, req, '/sitemap.xml');
  const ps = (await env.DB.prepare("SELECT slug,date,updated FROM posts WHERE status='publicado' ORDER BY date DESC LIMIT 1000").all()).results;
  const extra = ps.map(p => `  <url><loc>${SITE}/blog/${esc(p.slug)}</loc><lastmod>${esc((p.updated || p.date).slice(0, 10))}</lastmod></url>`).join('\n');
  return new Response(m.html.replace('</urlset>', () => extra + '\n</urlset>'), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
