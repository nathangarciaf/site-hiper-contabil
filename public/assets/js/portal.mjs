// Portal do empregador (/formularios)
import { criarApi, esc, quando, aviso, selo, semAcento } from './comum.mjs';
import { montarFicha } from './ficha.mjs';
import { fichaEmBranco, situacoes, formatarCnpj } from './ficha-esquema.mjs';

const el = document.getElementById('portal');
const api = criarApi('/api/empresa/', () => { if (!ficha) { empresa = null; acesso('entrar', 'Sua sessão expirou. Entre novamente.'); } });
let empresa = null, ficha = null;

const campo = (nome, rotulo, extra = '', dica = '') => `<label for="p-${nome}">${rotulo}<input id="p-${nome}" name="${nome}" required ${extra}>${dica ? `<small>${dica}</small>` : ''}</label>`;
const CNPJ = campo('cnpj', 'CNPJ', 'maxlength="18" autocomplete="username" autocapitalize="characters" placeholder="00.000.000/0000-00"');
const senhaNova = (r = 'Senha') => campo('password', r, 'type="password" minlength="10" maxlength="128" autocomplete="new-password"', 'Use pelo menos 10 caracteres.') + campo('confirm', 'Confirmar senha', 'type="password" minlength="10" maxlength="128" autocomplete="new-password"');

const TELAS = {
  entrar: { titulo: 'Portal do empregador', texto: 'Entre com o CNPJ e a senha para preencher, consultar e corrigir as fichas da empresa.', botao: 'Entrar',
    corpo: () => CNPJ + campo('password', 'Senha', 'type="password" maxlength="128" autocomplete="current-password"') },
  cadastrar: { titulo: 'Cadastrar empresa', texto: 'Depois do cadastro, a equipe da Hiper confere os dados e libera o acesso.', botao: 'Enviar cadastro',
    corpo: () => CNPJ + campo('company', 'Razão social', 'maxlength="250" autocomplete="organization"') + campo('name', 'Nome do responsável', 'maxlength="200" autocomplete="name"') + campo('email', 'E-mail de contato', 'type="email" maxlength="200" autocomplete="email"') + campo('phone', 'Telefone / WhatsApp', 'maxlength="30" inputmode="tel" autocomplete="tel"') + senhaNova() +
      '<label class="sim-ok" for="p-aceite"><input type="checkbox" id="p-aceite" name="aceite" required> <span>Li a <a href="/privacidade" target="_blank">política de privacidade</a> e declaro que represento esta empresa.</span></label>' },
  redefinir: { titulo: 'Criar nova senha', texto: 'Peça um código à Hiper pelo WhatsApp ou telefone. Ele vale por 24 horas.', botao: 'Salvar nova senha',
    corpo: () => CNPJ + campo('codigo', 'Código recebido', 'maxlength="40" autocomplete="one-time-code" autocapitalize="characters"') + senhaNova('Nova senha') },
};

function acesso(tela, mensagem = '', tipo = 'info') {
  const t = TELAS[tela], outros = { entrar: [['cadastrar', 'Cadastrar empresa'], ['redefinir', 'Esqueci a senha']], cadastrar: [['entrar', 'Já tenho acesso']], redefinir: [['entrar', 'Voltar para o login']] }[tela];
  el.innerHTML = `<div class="portal-grade"><div><span class="eyebrow">Departamento pessoal</span><h2 style="margin-top:12px">Ficha de admissão online</h2>
    <p class="portal-texto">Para funcionário, menor aprendiz ou estagiário. Preencha em etapas, salve quando quiser e acompanhe a análise.</p>
    <ul class="portal-lista"><li>Empresa, colaborador e endereço</li><li>Contrato, remuneração e benefícios</li><li>Dependentes e jornada de trabalho</li><li>Conferência e checklist de documentos</li></ul>
    <div class="acoes"><a class="btn btn-contorno btn-peq" href="/formularios?previa=1">Ver o formulário</a><a class="btn btn-contorno btn-peq" href="/modelos/ficha-admissao-funcionario.docx" download>Baixar em Word</a></div></div>
    <form class="form" id="form-acesso"><h3>${t.titulo}</h3><p class="nota">${t.texto}</p>${t.corpo()}<p id="acesso-msg" role="status" hidden></p><button class="btn btn-wa" type="submit">${t.botao}</button><div class="portal-links">${outros.map(([k, r]) => `<button type="button" class="link-acao" data-tela="${k}">${r}</button>`).join('')}</div><p class="nota">Esta área é separada do Portal do Cliente (Nibo).</p></form></div>`;
  aviso(document.getElementById('acesso-msg'), mensagem, tipo);
  const f = document.getElementById('form-acesso');
  f.cnpj.addEventListener('blur', () => { f.cnpj.value = formatarCnpj(f.cnpj.value); });
  f.addEventListener('click', e => { const k = e.target.dataset.tela; if (k) acesso(k); });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f)), m = document.getElementById('acesso-msg'), b = f.querySelector('[type=submit]');
    if (d.confirm !== undefined && d.password !== d.confirm) return aviso(m, 'As senhas não são iguais.', 'erro');
    delete d.confirm; if (tela === 'cadastrar') d.aceite = f.aceite.checked;
    b.disabled = true; aviso(m, 'Aguarde…');
    try {
      const r = await api(tela, { metodo: 'POST', dados: d });
      if (tela === 'entrar') { empresa = r.empresa; return abrir(); }
      acesso('entrar', tela === 'cadastrar' ? 'Cadastro recebido. A equipe da Hiper vai conferir os dados e liberar o acesso; depois é só entrar com o CNPJ e a senha.' : 'Senha alterada. Entre com a nova senha.', 'ok');
    } catch (x) { aviso(m, x.message, 'erro'); b.disabled = false; }
  });
}

const topo = () => `<div class="portal-topo"><div><strong>${esc(empresa.company)}</strong><small>${formatarCnpj(empresa.cnpj)} · ${esc(empresa.name)}</small></div><button type="button" class="btn btn-contorno btn-peq" data-sair>Sair</button></div>`;

async function lista(mensagem) {
  let itens;
  try { itens = (await api('fichas')).itens; } catch (e) { if (empresa) el.innerHTML = topo() + `<p class="aviso aviso-erro">${esc(e.message)}</p>`; return; }
  const CART = [['em_preenchimento', 'Em preenchimento'], ['aguardando', 'Enviadas / em análise'], ['rejeitado', 'Precisam de correção'], ['concluido', 'Concluídas']];
  const bate = (x, s) => !s || (s === 'aguardando' ? ['enviado', 'em_analise'].includes(x.status) : x.status === s);
  let filtro = '', busca = '';
  el.innerHTML = `${topo()}<p class="aviso aviso-erro" id="lista-msg" ${mensagem ? '' : 'hidden'}>${esc(mensagem || '')}</p>
    <div class="faixa-ficha"><span><strong>Nova ficha de admissão</strong><br>Inicie uma ficha para cada colaborador.</span><span></span><button type="button" class="btn btn-wa btn-peq" data-nova>Nova ficha</button></div>
    <div class="contadores">${CART.map(([k, r]) => `<button type="button" aria-pressed="false" data-filtro="${k}"><strong>${itens.filter(x => bate(x, k)).length}</strong><span>${r}</span></button>`).join('')}</div>
    <div class="busca"><label class="sr-only" for="busca-ficha">Buscar ficha</label><input id="busca-ficha" type="search" placeholder="Buscar por protocolo, colaborador ou motivo"></div><div id="fichas"></div>`;
  const pintar = () => {
    const q = semAcento(busca), l = itens.filter(x => bate(x, filtro) && semAcento(`${x.protocol} ${x.worker} ${x.reason}`).includes(q));
    document.getElementById('fichas').innerHTML = l.length ? `<div class="tabela">${l.map(x => `<button type="button" class="linha" data-ficha="${x.id}"><span><strong>${esc(x.worker || 'Colaborador não informado')}</strong><small>${esc(x.protocol)} · ${quando(x.updated)}</small>${x.reason ? `<small class="motivo">${esc(x.reason)}</small>` : ''}</span>${selo(x.status, situacoes[x.status])}<span class="link-acao">${{ em_preenchimento: 'Continuar', rejeitado: 'Corrigir' }[x.status] || 'Consultar'}</span></button>`).join('')}</div>` : `<p class="nota">${itens.length ? 'Nenhuma ficha encontrada com esse filtro.' : 'Você ainda não tem fichas. Comece por “Nova ficha”.'}</p>`;
  };
  document.getElementById('busca-ficha').addEventListener('input', e => { busca = e.target.value; pintar(); });
  el.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', () => {
    filtro = filtro === b.dataset.filtro ? '' : b.dataset.filtro;
    el.querySelectorAll('[data-filtro]').forEach(y => y.setAttribute('aria-pressed', y.dataset.filtro === filtro)); pintar();
  }));
  pintar();
}
async function abrirFicha(id) {
  try {
    const r = await api('fichas/' + id);
    el.innerHTML = `${topo()}<p><button type="button" class="link-acao" data-voltar>← Voltar às fichas da empresa</button></p><div id="ficha"></div>`;
    ficha = montarFicha(document.getElementById('ficha'), r, { modo: 'editar', api });
  } catch (e) { if (empresa) { history.replaceState(null, '', '/formularios'); lista(e.message); } }
}
function abrir() {
  const id = new URLSearchParams(location.search).get('ficha');
  if (ficha) { ficha.descartar(); ficha = null; }
  return id ? abrirFicha(id) : lista();
}
async function sairDaFicha() { if (!ficha || await ficha.encerrar()) { ficha = null; return true; } return false; }

el.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('sair' in b.dataset) {
    if (!await sairDaFicha()) return;
    try { await api('sair', { metodo: 'POST' }); } catch { /* sessão já encerrada */ }
    empresa = null; history.replaceState(null, '', '/formularios'); acesso('entrar', 'Você saiu da conta.');
  } else if ('nova' in b.dataset) {
    b.disabled = true;
    try { const r = await api('fichas', { metodo: 'POST' }); history.pushState(null, '', '?ficha=' + r.id); abrir(); }
    catch (x) { b.disabled = false; aviso(document.getElementById('lista-msg'), x.message, 'erro'); }
  } else if (b.dataset.ficha) { history.pushState(null, '', '?ficha=' + b.dataset.ficha); abrir(); }
  else if ('voltar' in b.dataset) { if (await sairDaFicha()) { history.pushState(null, '', '/formularios'); abrir(); } }
});
window.addEventListener('popstate', () => { if (empresa) abrir(); });

if (new URLSearchParams(location.search).has('previa')) {
  el.innerHTML = '<p class="aviso aviso-info">Esta é uma prévia para consulta. Para preencher e salvar, <a href="/formularios">acesse sua conta</a>.</p><div id="ficha"></div>';
  montarFicha(document.getElementById('ficha'), { data: fichaEmBranco(), status: 'em_preenchimento', notes: {}, history: [] }, { modo: 'previa' });
} else {
  api('sessao').then(s => { if (s.autenticado) { empresa = s.empresa; abrir(); } else acesso('entrar'); })
    .catch(() => acesso('entrar', 'O portal está indisponível no momento. Tente mais tarde ou baixe a ficha em Word.', 'erro'));
}
