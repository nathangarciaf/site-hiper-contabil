// Painel da equipe (/admin): blog, vídeos, fichas, empresas e usuários.
import { criarApi, esc, quando, dataBR, aviso, selo, semAcento } from './comum.mjs';
import { montarFicha } from './ficha.mjs';
import { situacoes, formatarCnpj, rotulos } from './ficha-esquema.mjs';

const el = document.getElementById('painel');
const api = criarApi('/api/', () => { if (sujo) aviso(document.getElementById('msg'), 'Sua sessão expirou. Abra /admin em outra aba, entre e volte aqui para salvar.', 'erro'); else { conta = null; login('Sua sessão expirou. Entre novamente.'); } });
let conta = null, sujo = false, ficha = null;
const $ = s => el.querySelector(s);
const pode = a => conta.role === 'master' || conta.permissions.includes(a);
const CATEGORIAS = ['Notícias', 'Comunicados', 'Orientações'];
const slugDe = s => semAcento(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 200);
const hoje = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const dados = f => Object.fromEntries(new FormData(f));
const msg = (t, tipo) => aviso(document.getElementById('msg'), t, tipo);
const largar = () => !sujo || window.confirm('Há alterações não salvas. Descartar?');
window.addEventListener('beforeunload', e => { if (sujo) { e.preventDefault(); e.returnValue = ''; } });

const inp = (nome, rotulo, valor = '', extra = '') => `<label for="f-${nome}">${rotulo}<input id="f-${nome}" name="${nome}" value="${esc(valor)}" ${extra}></label>`;
const sel = (nome, rotulo, ops, v) => `<label for="f-${nome}">${rotulo}<select id="f-${nome}" name="${nome}">${ops.map(([k, r]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>`;
const chk = (nome, rotulo, v, extra = '') => `<label class="marca"><input type="checkbox" name="${nome}"${v ? ' checked' : ''} ${extra}> <span>${rotulo}</span></label>`;

// ---------- Acesso ----------
function login(texto = '', tipo = 'info', configurado = true) {
  sujo = false;
  el.innerHTML = `<form class="form painel-login"><h1>${configurado ? 'Área restrita' : 'Criar acesso administrativo'}</h1><p class="nota">${configurado ? 'Acesso exclusivo da equipe Hiper.' : 'Cadastre o Master principal com o código de instalação definido no Cloudflare.'}</p>
    ${configurado ? '' : inp('codigo', 'Código de instalação', '', 'required maxlength="200" autocomplete="off" type="password"') + inp('name', 'Seu nome', '', 'required maxlength="100" autocomplete="name"')}
    ${inp('email', 'E-mail', '', 'type="email" required maxlength="200" autocomplete="username"')}${inp('password', 'Senha', '', `type="password" required maxlength="128" ${configurado ? 'autocomplete="current-password"' : 'minlength="10" autocomplete="new-password"'}`)}
    ${configurado ? '' : inp('confirm', 'Confirmar senha', '', 'type="password" required minlength="10" maxlength="128" autocomplete="new-password"') + '<p class="nota">Use pelo menos 10 caracteres.</p>'}
    <p id="msg" role="status" hidden></p><button class="btn btn-wa" type="submit">${configurado ? 'Entrar' : 'Criar acesso'}</button></form>`;
  msg(texto, tipo);
  $('form').addEventListener('submit', async e => {
    e.preventDefault();
    const d = dados(e.target), b = $('[type=submit]');
    if (!configurado && d.password !== d.confirm) return msg('As senhas não são iguais.', 'erro');
    b.disabled = true; msg('Aguarde…');
    try { conta = (await api(configurado ? 'equipe/entrar' : 'equipe/primeiro-acesso', { metodo: 'POST', dados: d })).conta; rota(); }
    catch (x) { msg(x.message, 'erro'); b.disabled = false; }
  });
}

// ---------- Estrutura ----------
const ABAS = [['inicio', 'Visão geral', () => true], ['blog', 'Blog e comunicados', () => pode('posts')], ['videos', 'Vídeos do Instagram', () => pode('videos')], ['fichas', 'Fichas de admissão', () => pode('forms')], ['empresas', 'Empresas', () => pode('forms')], ['usuarios', 'Usuários', () => conta.role === 'master'], ['senha', 'Minha senha', () => true]];
const TELAS = { inicio, blog, videos, fichas, empresas, usuarios, senha };
let atual = '';
function rota() {
  if (!conta) return;
  const nome = location.hash.slice(1).split('/')[0] || 'inicio';
  const aba = ABAS.find(a => a[0] === nome && a[2]()) || ABAS[0];
  if (ficha) { ficha.descartar(); ficha = null; }
  sujo = false; atual = aba[0];
  el.innerHTML = `<div class="painel-topo"><div><strong>Hiper · Administração</strong><small>${esc(conta.name)} · ${conta.role === 'master' ? 'Master' : 'Restrito'}</small></div><div class="acoes"><a class="btn btn-contorno btn-peq" href="/" target="_blank" rel="noopener">Ver site</a><button type="button" class="btn btn-contorno btn-peq" id="sair">Sair</button></div></div>
    <nav class="painel-abas" aria-label="Administração">${ABAS.filter(a => a[2]()).map(a => `<a href="#${a[0]}"${a[0] === aba[0] ? ' aria-current="page"' : ''}>${a[1]}</a>`).join('')}</nav><p id="msg" role="status" hidden></p><div id="area"><p class="nota">Carregando…</p></div>`;
  $('#sair').addEventListener('click', async () => {
    if (!largar()) return;
    try { await api('equipe/sair', { metodo: 'POST' }); } catch { /* sessão já encerrada */ }
    conta = null; login('Você saiu do painel.');
  });
  $('.painel-abas').addEventListener('click', e => { if (e.target.closest('a') && !largar()) e.preventDefault(); });
  TELAS[aba[0]]($('#area')).catch(x => { if (conta) { $('#area').innerHTML = ''; msg(x.message, 'erro'); } });
}
window.addEventListener('hashchange', () => { if (conta && location.hash.slice(1).split('/')[0] !== atual) rota(); });

async function inicio(a) {
  const cart = [];
  if (pode('forms')) {
    const [f, e] = await Promise.all([api('painel/fichas'), api('painel/empresas')]);
    cart.push(['fichas', f.itens.filter(x => x.status === 'enviado').length, 'fichas recebidas para analisar'], ['fichas', f.itens.filter(x => x.status === 'em_analise').length, 'fichas em análise'], ['empresas', e.itens.filter(x => x.status === 'pendente').length, 'empresas aguardando liberação']);
  }
  if (pode('posts')) { const p = (await api('painel/posts')).itens; cart.push(['blog', p.filter(x => x.status === 'publicado').length, 'publicações no ar'], ['blog', p.filter(x => x.status === 'rascunho').length, 'rascunhos']); }
  if (pode('videos')) { const v = (await api('painel/videos')).itens; cart.push(['videos', v.filter(x => x.status === 'publicado').length, 'vídeos no site'], ['videos', v.filter(x => x.status === 'oculto').length, 'vídeos ocultos']); }
  a.innerHTML = `<h1>Visão geral</h1>${cart.length ? `<div class="contadores">${cart.map(([h, n, r]) => `<a href="#${h}"><strong>${n}</strong><span>${r}</span></a>`).join('')}</div>` : '<p>Seu usuário ainda não tem áreas liberadas. Fale com o Master.</p>'}`;
}

// ---------- Blog ----------
async function blog(a) {
  let itens = (await api('painel/posts')).itens, p = null;
  a.innerHTML = '<h1>Blog e comunicados</h1><div class="editor"><aside><button type="button" class="btn btn-wa btn-peq" data-novo>Nova publicação</button><div class="editor-lista"></div></aside><div class="editor-corpo"><p class="nota">Escolha uma publicação ou crie uma nova.</p></div></div>';
  const listar = () => { $('.editor-lista').innerHTML = itens.map(x => `<button type="button" data-id="${esc(x.id)}"${p && x.id === p.id ? ' aria-current="true"' : ''}><strong>${esc(x.title)}</strong><small>${esc(x.category)} · ${dataBR(x.date) || 'sem data'} · ${x.status === 'publicado' ? 'publicado' : 'rascunho'}</small></button>`).join('') || '<p class="nota">Nenhuma publicação.</p>'; };
  const abrir = x => {
    p = x; sujo = false; msg('');
    $('.editor-corpo').innerHTML = `<form class="form">${inp('title', 'Título', p.title, 'required maxlength="250"')}<div class="linha2">${sel('category', 'Categoria', CATEGORIAS.map(c => [c, c]), p.category)}${inp('date', 'Data', p.date, 'type="date"')}</div>
      ${inp('slug', 'Endereço da página (opcional)', p.slug, 'maxlength="200" placeholder="criado a partir do título"')}
      <label for="f-summary">Resumo<textarea id="f-summary" name="summary" rows="2" maxlength="2000">${esc(p.summary)}</textarea></label>
      <label for="f-body">Texto<textarea id="f-body" name="body" rows="14" maxlength="100000">${esc(p.body)}</textarea><small>Deixe uma linha em branco entre os parágrafos. Use “## ” para subtítulo e “- ” para lista.</small></label>
      ${inp('cover', 'Imagem de capa (opcional)', p.cover, 'maxlength="2000" placeholder="https://… ou /assets/img/foto.jpg"')}
      <div class="acoes"><button class="btn btn-wa btn-peq" data-status="publicado">${p.status === 'publicado' ? 'Salvar e manter no ar' : 'Publicar no site'}</button><button class="btn btn-contorno btn-peq" data-status="rascunho">${p.status === 'publicado' ? 'Tirar do ar (rascunho)' : 'Salvar rascunho'}</button>${p.version && p.status === 'publicado' ? `<a class="btn btn-contorno btn-peq" href="/blog/${esc(p.slug)}" target="_blank" rel="noopener">Ver no site</a>` : ''}${p.version && p.status === 'rascunho' ? '<button type="button" class="link-acao perigo" data-excluir>Excluir rascunho</button>' : ''}</div></form>`;
    const f = $('.editor-corpo form');
    f.addEventListener('input', () => { sujo = true; });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const status = e.submitter?.dataset.status || 'rascunho', d = dados(f);
      const slug = slugDe(d.slug || d.title);
      if (p.status === 'publicado' && status === 'rascunho' && !window.confirm('Tirar esta publicação do ar?')) return;
      f.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        const r = await api('painel/posts/' + encodeURIComponent(p.id), { metodo: 'PUT', dados: { ...d, slug, status, version: p.version } });
        itens = [r, ...itens.filter(x => x.id !== r.id)].sort((x, y) => y.date.localeCompare(x.date));
        abrir(r); listar(); msg(status === 'publicado' ? 'Publicação salva e disponível no site.' : 'Rascunho salvo.', 'ok');
      } catch (x) { f.querySelectorAll('button').forEach(b => { b.disabled = false; }); msg(x.message, 'erro'); }
    });
    f.querySelector('[data-excluir]')?.addEventListener('click', async () => {
      if (!window.confirm('Excluir este rascunho? Não é possível desfazer.')) return;
      try { await api('painel/posts/' + encodeURIComponent(p.id), { metodo: 'DELETE', dados: { version: p.version } }); itens = itens.filter(x => x.id !== p.id); p = null; sujo = false; $('.editor-corpo').innerHTML = ''; listar(); msg('Rascunho excluído.', 'ok'); } catch (x) { msg(x.message, 'erro'); }
    });
  };
  a.querySelector('.editor').addEventListener('click', e => {
    const b = e.target.closest('aside button'); if (!b || !largar()) return;
    abrir('novo' in b.dataset ? { id: crypto.randomUUID(), title: '', slug: '', category: 'Notícias', date: hoje(), summary: '', body: '', cover: '', status: 'rascunho' } : itens.find(x => x.id === b.dataset.id));
    listar();
  });
  listar();
}

// ---------- Vídeos ----------
async function videos(a) {
  let itens = [], busca = '', filtro = '', limite = 30;
  const estado = s => (!s.configurado ? 'Instagram não conectado. Os vídeos já cadastrados continuam no site.' : s.erro ? s.erro : s.ultimoSucesso ? `Última sincronização: ${quando(s.ultimoSucesso)} · ${s.importados} vídeo(s) novo(s)${s.capasNovas ? ` · ${s.capasNovas} capa(s) salva(s)` : ''}.${s.capasPendentes ? ` Faltam ${s.capasPendentes} capa(s); elas vêm nas próximas sincronizações.` : ''}` : 'Conectado. Ainda não sincronizou.');
  a.innerHTML = `<h1>Vídeos do Instagram</h1><div class="faixa-ficha"><span><strong>Sincronização</strong><br><span id="ig-estado"></span></span><span></span><button type="button" class="btn btn-contorno btn-peq" id="sinc">Sincronizar agora</button><button type="button" class="btn btn-wa btn-peq" id="novo-video">Adicionar vídeo</button></div>
    <p class="nota">Destaque: os 6 mais recentes em destaque aparecem na página inicial. Oculto: sai do site e a sincronização não o traz de volta.</p><div id="video-form"></div>
    <div class="busca"><label class="sr-only" for="busca-v">Buscar vídeo</label><input id="busca-v" type="search" placeholder="Buscar pelo título"></div>
    <div class="filtros">${[['', 'Todos'], ['destaque', 'Em destaque'], ['publicado', 'No site'], ['oculto', 'Ocultos']].map(([k, r], i) => `<button type="button" class="filtro" data-filtro="${k}" aria-pressed="${!i}">${r}</button>`).join('')}</div><div id="lista-v"></div>`;
  const carregar = async () => { itens = (await api('painel/videos')).itens; pintar(); };
  const pintar = () => {
    const q = semAcento(busca), l = itens.filter(v => semAcento(v.title).includes(q) && (!filtro || (filtro === 'destaque' ? v.featured && v.status === 'publicado' : v.status === filtro)));
    $('#lista-v').innerHTML = (l.length ? `<div class="tabela">${l.slice(0, limite).map(v => `<div class="linha"><span><strong>${esc(v.title)}</strong><small>${dataBR(v.date) || 'sem data'} · <a href="${esc(v.url)}" target="_blank" rel="noopener">ver no Instagram</a></small></span><span class="selos">${v.featured && v.status === 'publicado' ? selo('destaque', 'Destaque') : ''}${selo(v.status === 'oculto' ? 'rejeitado' : 'concluido', v.status === 'oculto' ? 'Oculto' : 'No site')}</span><span class="linha-acoes"><button type="button" class="link-acao" data-v="${esc(v.id)}" data-a="destaque">${v.featured ? 'Tirar destaque' : 'Destacar'}</button><button type="button" class="link-acao" data-v="${esc(v.id)}" data-a="ocultar">${v.status === 'oculto' ? 'Mostrar no site' : 'Ocultar'}</button><button type="button" class="link-acao" data-v="${esc(v.id)}" data-a="editar">Editar</button></span></div>`).join('')}</div>` : '<p class="nota">Nenhum vídeo encontrado.</p>') + (l.length > limite ? `<button type="button" class="btn btn-contorno btn-peq" data-mais>Mostrar mais (${l.length - limite})</button>` : '');
  };
  const gravar = async (v, m) => { try { await api('painel/videos/' + encodeURIComponent(v.id), { metodo: 'PUT', dados: { ...v, ...m } }); await carregar(); msg('Alteração salva.', 'ok'); return true; } catch (x) { msg(x.message, 'erro'); return false; } };
  const form = v => {
    const x = $('#video-form');
    x.innerHTML = `<form class="form">${v ? '' : inp('url', 'Link do Reel ou publicação', '', 'type="url" required maxlength="300" placeholder="https://www.instagram.com/reel/…"')}${inp('title', 'Título', v?.title, 'required maxlength="250"')}<label for="f-description">Resumo<textarea id="f-description" name="description" rows="3" maxlength="2000">${esc(v?.description || '')}</textarea></label><div class="linha2">${inp('date', 'Data', v?.date ?? hoje(), 'type="date"')}${sel('status', 'Situação', [['publicado', 'No site'], ['oculto', 'Oculto']], v?.status || 'publicado')}</div>${chk('featured', 'Destacar na página inicial', v ? v.featured : true)}<div class="acoes"><button class="btn btn-wa btn-peq">Salvar</button><button type="button" class="btn btn-contorno btn-peq" data-fechar>Cancelar</button></div></form>`;
    const f = x.firstElementChild; f.addEventListener('input', () => { sujo = true; });
    f.querySelector('[data-fechar]').addEventListener('click', () => { if (largar()) { sujo = false; x.innerHTML = ''; } });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const d = { ...dados(f), featured: f.featured.checked };
      if (v) { if (await gravar(v, d)) { sujo = false; x.innerHTML = ''; } return; }
      try { await api('painel/videos', { metodo: 'POST', dados: d }); sujo = false; x.innerHTML = ''; await carregar(); msg('Vídeo adicionado.', 'ok'); } catch (y) { msg(y.message, 'erro'); }
    });
    x.scrollIntoView({ block: 'center' });
  };
  a.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'novo-video') { if (largar()) form(null); return; }
    if (b.id === 'sinc') {
      b.disabled = true; $('#ig-estado').textContent = 'Sincronizando…';
      try { $('#ig-estado').textContent = estado(await api('painel/instagram/sincronizar', { metodo: 'POST' })); await carregar(); } catch (x) { $('#ig-estado').textContent = x.message; }
      b.disabled = false; return;
    }
    if ('mais' in b.dataset) { limite += 30; return pintar(); }
    if (b.dataset.filtro !== undefined) { filtro = b.dataset.filtro; limite = 30; a.querySelectorAll('[data-filtro]').forEach(x => x.setAttribute('aria-pressed', x === b)); return pintar(); }
    const v = itens.find(x => x.id === b.dataset.v); if (!v) return;
    if (b.dataset.a === 'editar') { if (largar()) form(v); return; }
    b.disabled = true;
    await gravar(v, b.dataset.a === 'destaque' ? { featured: !v.featured } : { status: v.status === 'oculto' ? 'publicado' : 'oculto' });
    b.disabled = false;
  };
  $('#busca-v').addEventListener('input', e => { busca = e.target.value; pintar(); });
  await carregar();
  $('#ig-estado').textContent = estado(await api('painel/instagram'));
}

// ---------- Fichas ----------
async function fichas(a) {
  let itens = (await api('painel/fichas')).itens, busca = '', filtro = '', emp = '';
  const CART = [['enviado', 'Recebidas'], ['em_analise', 'Em análise'], ['rejeitado', 'Correções pedidas'], ['concluido', 'Concluídas']];
  const lista = () => {
    a.innerHTML = `<h1>Fichas de admissão</h1><div class="contadores">${CART.map(([k, r]) => `<button type="button" data-filtro="${k}" aria-pressed="${filtro === k}"><strong>${itens.filter(x => x.status === k).length}</strong><span>${r}</span></button>`).join('')}</div>
      <div class="busca"><label class="sr-only" for="busca-f">Buscar ficha</label><input id="busca-f" type="search" value="${esc(busca)}" placeholder="Protocolo, CNPJ, empresa ou colaborador"><label class="sr-only" for="emp-f">Empresa</label><select id="emp-f"><option value="">Todas as empresas</option>${[...new Map(itens.map(x => [x.cnpj, x.company]))].map(([c, n]) => `<option value="${c}"${emp === c ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div><div id="lista-f"></div>`;
    $('#busca-f').addEventListener('input', e => { busca = e.target.value; linhas(); });
    $('#emp-f').addEventListener('change', e => { emp = e.target.value; linhas(); });
    linhas();
  };
  const linhas = () => {
    const q = semAcento(busca), l = itens.filter(x => (!filtro || x.status === filtro) && (!emp || x.cnpj === emp) && semAcento(`${x.protocol} ${x.cnpj} ${formatarCnpj(x.cnpj)} ${x.company} ${x.worker} ${x.reason}`).includes(q));
    $('#lista-f').innerHTML = l.length ? `<div class="tabela">${l.map(x => `<button type="button" class="linha" data-id="${x.id}"><span><strong>${esc(x.worker || 'Sem nome')}</strong><small>${esc(x.protocol)} · ${esc(x.company)} · ${formatarCnpj(x.cnpj)}</small><small>${quando(x.updated)}</small>${x.reason ? `<small class="motivo">${esc(x.reason)}</small>` : ''}</span>${selo(x.status, situacoes[x.status])}<span class="link-acao">Abrir</span></button>`).join('')}</div>` : '<p class="nota">Nenhuma ficha encontrada.</p>';
  };
  const abrir = async id => {
    let r; try { r = await api('painel/fichas/' + id); } catch (x) { return msg(x.message, 'erro'); }
    msg('');
    a.innerHTML = `<p><button type="button" class="link-acao" data-voltar>← Voltar às fichas</button></p><p class="nota">Contato: ${esc(r.employer.name)} · ${esc(r.employer.phone)} · ${esc(r.employer.email)}</p><div id="ficha"></div><div id="decisao"></div>`;
    if (ficha) ficha.descartar();
    ficha = montarFicha($('#ficha'), r, { modo: 'ver' });
    decisao(r);
  };
  const decidir = async (r, d) => {
    try { const n = await api('painel/fichas/' + r.id, { metodo: 'POST', dados: { revision: r.revision, ...d } }); sujo = false; itens = (await api('painel/fichas')).itens; await abrir(n.id); msg('Situação atualizada. A empresa verá o resultado no portal.', 'ok'); } catch (x) { msg(x.message, 'erro'); }
  };
  const decisao = r => {
    const x = $('#decisao');
    if (r.status === 'enviado') { x.innerHTML = '<button type="button" class="btn btn-wa">Iniciar análise</button>'; x.firstElementChild.addEventListener('click', () => decidir(r, { status: 'em_analise' })); return; }
    if (r.status !== 'em_analise') { x.innerHTML = ''; return; }
    const linha = () => `<div class="apontamento"><select aria-label="Campo"><option value="">Campo</option>${Object.entries(rotulos).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select><input aria-label="O que corrigir" maxlength="1000" placeholder="O que precisa ser corrigido?"><button type="button" class="link-acao perigo" data-tirar>Remover</button></div>`;
    x.innerHTML = `<section class="form"><h3>Resultado da análise</h3><label for="motivo">Motivo e orientações de correção<textarea id="motivo" rows="3" maxlength="2000" placeholder="Ex.: o endereço não informa o número do imóvel."></textarea></label><strong>Apontamentos por campo (opcional)</strong><div id="notas"></div><button type="button" class="link-acao" data-mais>+ Apontar campo</button><div class="acoes"><button type="button" class="btn btn-contorno btn-peq" data-rejeitar>Pedir correção</button><button type="button" class="btn btn-wa btn-peq" data-concluir>Concluir análise</button></div></section>`;
    x.addEventListener('input', () => { sujo = true; });
    x.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if ('mais' in b.dataset) $('#notas').insertAdjacentHTML('beforeend', linha());
      else if ('tirar' in b.dataset) b.parentNode.remove();
      else if ('concluir' in b.dataset) { if (window.confirm('Concluir esta ficha? Ela não poderá mais ser alterada.')) decidir(r, { status: 'concluido' }); }
      else if ('rejeitar' in b.dataset) {
        const notes = {};
        x.querySelectorAll('.apontamento').forEach(n => { const [k, t] = n.querySelectorAll('select,input'); if (k.value && t.value.trim()) notes[k.value] = (notes[k.value] ? notes[k.value] + ' ' : '') + t.value.trim(); });
        if (!$('#motivo').value.trim()) { msg('Informe o motivo da correção.', 'erro'); $('#motivo').focus(); return; }
        decidir(r, { status: 'rejeitado', reason: $('#motivo').value, notes });
      }
    };
  };
  a.onclick = async e => {
    const b = e.target.closest('button'); if (!b || b.closest('#ficha,#decisao')) return;
    if (b.dataset.filtro) { filtro = filtro === b.dataset.filtro ? '' : b.dataset.filtro; lista(); }
    else if (b.dataset.id) abrir(b.dataset.id);
    else if ('voltar' in b.dataset && largar()) { sujo = false; if (ficha) { ficha.descartar(); ficha = null; } lista(); }
  };
  lista();
}

// ---------- Empresas ----------
async function empresas(a) {
  let itens = (await api('painel/empresas')).itens;
  const ROT = { pendente: 'Aguardando liberação', ativo: 'Liberada', bloqueado: 'Bloqueada' }, COR = { pendente: 'em_analise', ativo: 'concluido', bloqueado: 'rejeitado' };
  const pintar = () => {
    a.innerHTML = `<h1>Empresas</h1><p class="nota">Antes de liberar, confirme por telefone ou WhatsApp que a pessoa representa a empresa. Um CNPJ válido não comprova isso.</p>${itens.length ? `<div class="tabela">${itens.map(c => `<div class="linha"><span><strong>${esc(c.company)}</strong><small>${formatarCnpj(c.cnpj)} · ${c.fichas} ficha(s)</small><small>${esc(c.name)} · ${esc(c.phone)} · ${esc(c.email)}</small></span>${selo(COR[c.status], ROT[c.status])}<span class="linha-acoes">${c.status === 'ativo' ? `<button type="button" class="link-acao" data-id="${c.id}" data-a="codigo">Gerar código de senha</button><button type="button" class="link-acao perigo" data-id="${c.id}" data-a="bloqueado">Bloquear</button>` : `<button type="button" class="link-acao" data-id="${c.id}" data-a="ativo">Liberar</button>`}${c.status === 'pendente' ? `<button type="button" class="link-acao perigo" data-id="${c.id}" data-a="excluir">Recusar e excluir</button>` : ''}</span></div>`).join('')}</div>` : '<p class="nota">Nenhuma empresa cadastrada.</p>'}`;
  };
  a.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const c = itens.find(x => x.id === b.dataset.id), ac = b.dataset.a;
    if (ac === 'bloqueado' && !window.confirm(`Bloquear o acesso de ${c.company}?`)) return;
    if (ac === 'excluir' && !window.confirm(`Recusar e excluir o cadastro de ${c.company}? Não é possível desfazer.`)) return;
    b.disabled = true;
    try {
      if (ac === 'codigo') { const r = await api(`painel/empresas/${c.id}/codigo`, { metodo: 'POST' }); msg(`Código para ${c.company}: ${r.codigo} — vale 24 horas. Envie só para o responsável; ele usa “Esqueci a senha” em /formularios.`, 'ok'); b.disabled = false; return; }
      itens = (ac === 'excluir' ? await api('painel/empresas/' + c.id, { metodo: 'DELETE' }) : await api('painel/empresas/' + c.id, { metodo: 'PUT', dados: { status: ac } })).itens;
      msg('Cadastro atualizado.', 'ok'); pintar();
    } catch (x) { msg(x.message, 'erro'); b.disabled = false; }
  };
  pintar();
}

// ---------- Usuários ----------
async function usuarios(a) {
  let itens = (await api('painel/usuarios')).itens;
  const AREAS = [['posts', 'Blog e comunicados'], ['videos', 'Vídeos'], ['forms', 'Fichas e empresas']];
  const pintar = () => { a.innerHTML = `<h1>Usuários e permissões</h1><p><button type="button" class="btn btn-wa btn-peq" data-novo>Novo usuário</button></p><div id="u-form"></div><div class="tabela">${itens.map(u => `<div class="linha"><span><strong>${esc(u.name)}</strong><small>${esc(u.email)}</small><small>${u.role === 'master' ? 'Master: acesso completo' : u.permissions.map(p => AREAS.find(x => x[0] === p)[1]).join(', ') || 'Sem áreas liberadas'}</small></span>${selo(u.active ? 'concluido' : 'rejeitado', u.active ? 'Ativo' : 'Bloqueado')}<span class="linha-acoes">${u.principal || u.id === conta.id ? '<small>não editável aqui</small>' : `<button type="button" class="link-acao" data-id="${u.id}">Editar</button>`}</span></div>`).join('')}</div>`; };
  const form = u => {
    $('#u-form').innerHTML = `<form class="form"><h3>${u ? 'Editar usuário' : 'Novo usuário'}</h3>${inp('name', 'Nome', u?.name, 'required maxlength="100"')}${inp('email', 'E-mail', u?.email, 'type="email" required maxlength="200" autocomplete="off"')}${inp('password', u ? 'Nova senha (vazio mantém a atual)' : 'Senha inicial (10 ou mais caracteres)', '', `type="password" minlength="10" maxlength="128" autocomplete="new-password" ${u ? '' : 'required'}`)}${sel('role', 'Perfil', [['restricted', 'Restrito às áreas marcadas'], ['master', 'Master: acesso completo']], u?.role || 'restricted')}<div class="marcas">${AREAS.map(([k, r]) => chk('p-' + k, r, u?.role !== 'master' && u?.permissions.includes(k))).join('')}</div>${chk('active', 'Acesso ativo', u ? u.active : true)}<div class="acoes"><button class="btn btn-wa btn-peq">Salvar</button><button type="button" class="btn btn-contorno btn-peq" data-fechar>Cancelar</button></div></form>`;
    const f = $('#u-form form'); f.addEventListener('input', () => { sujo = true; });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const d = dados(f);
      try { itens = (await api('painel/usuarios' + (u ? '/' + u.id : ''), { metodo: u ? 'PUT' : 'POST', dados: { name: d.name, email: d.email, password: d.password, role: d.role, active: f.active.checked, permissions: AREAS.map(x => x[0]).filter(k => f['p-' + k].checked) } })).itens; sujo = false; pintar(); msg('Usuário salvo.', 'ok'); } catch (x) { msg(x.message, 'erro'); }
    });
  };
  a.onclick = e => {
    const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
    if ('novo' in b.dataset) { if (largar()) form(null); } else if (b.dataset.id) { if (largar()) form(itens.find(x => x.id === b.dataset.id)); } else if ('fechar' in b.dataset && largar()) { sujo = false; pintar(); }
  };
  pintar();
}

async function senha(a) {
  a.innerHTML = `<form class="form painel-login"><h1>Minha senha</h1>${inp('atual', 'Senha atual', '', 'type="password" required maxlength="128" autocomplete="current-password"')}${inp('nova', 'Nova senha (10 ou mais caracteres)', '', 'type="password" required minlength="10" maxlength="128" autocomplete="new-password"')}${inp('confirm', 'Confirmar nova senha', '', 'type="password" required minlength="10" maxlength="128" autocomplete="new-password"')}<button class="btn btn-wa">Alterar senha</button></form>`;
  a.firstElementChild.addEventListener('submit', async e => {
    e.preventDefault(); const d = dados(e.target);
    if (d.nova !== d.confirm) return msg('As senhas não são iguais.', 'erro');
    try { await api('equipe/senha', { metodo: 'POST', dados: d }); e.target.reset(); msg('Senha alterada. As outras sessões foram encerradas.', 'ok'); } catch (x) { msg(x.message, 'erro'); }
  });
}

api('equipe/sessao').then(s => { if (s.autenticado) { conta = s.conta; rota(); } else login('', 'info', s.configurado); })
  .catch(() => { el.innerHTML = '<p class="aviso aviso-erro">O painel está indisponível. Verifique se o servidor e o banco estão configurados.</p>'; });
