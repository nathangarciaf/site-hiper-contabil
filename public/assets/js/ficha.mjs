// Formulário da ficha de admissão: preenchimento (empresa), consulta (equipe) e prévia do modelo.
import { secoes, visivel, validarFicha, gruposDocumentos, documentos, rotulos, situacoes, formatarCnpj, etapaDo } from './ficha-esquema.mjs';
import { esc, quando, dataBR, selo } from './comum.mjs';

const FINALIDADES = [['family', 'Salário-família'], ['ir', 'Imposto de renda'], ['health', 'Plano de saúde / odontológico']];
const HORARIOS = [['start', 'Entrada'], ['breakOut', 'Saída para intervalo'], ['back', 'Retorno do intervalo'], ['end', 'Saída']];

// modo: 'editar' | 'ver' | 'previa'. api e aoAtualizar só são usados em 'editar'.
export function montarFicha(el, registro, { modo, api, aoAtualizar }) {
  let reg = registro, dados = structuredClone(registro.data), etapa = 0, erros = {}, sujo = false, ocupado = false, pausado = false, geracao = 0, timer, msg = '', msgTipo = 'info', fim = false;
  const editavel = () => modo === 'editar' && ['em_preenchimento', 'rejeitado'].includes(reg.status);

  const erro = k => (erros[k] ? `<small class="campo-erro" id="erro-${k}" role="alert">${esc(erros[k])}</small>` : '');
  const nota = k => (reg.notes?.[k] ? `<small class="campo-nota"><strong>Solicitação da equipe:</strong> ${esc(reg.notes[k])}</small>` : '');
  const travado = c => (!editavel() || c?.fixo ? ' disabled' : '');
  const invalido = k => (erros[k] ? ` aria-invalid="true" aria-describedby="erro-${k}"` : '');

  function campo(c) {
    const v = esc(dados[c.key] ?? ''), a = `id="c-${c.key}" data-campo="${c.key}"${travado(c)}${invalido(c.key)}`;
    let x;
    if (c.type === 'select') x = `<select ${a}><option value="">Selecione</option>${c.opcoes.map(o => `<option${dados[c.key] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else if (c.type === 'textarea') x = `<textarea ${a} rows="4" maxlength="5000">${v}</textarea>`;
    else x = `<input ${a} type="${c.type}" value="${v}"${c.type === 'number' ? ` min="0" step="${c.step || 1}"` : ''}${['number', 'date'].includes(c.type) ? '' : ' maxlength="250"'}${['cep', 'mobile', 'phone', 'nit', 'cpf'].includes(c.key) ? ' inputmode="numeric"' : ''}>`;
    return `<label class="${c.type === 'textarea' ? 'largo' : ''}" for="c-${c.key}"><span>${esc(c.label)}${c.required ? ' <b aria-label="obrigatório">*</b>' : ''}</span>${x}${c.dica ? `<small>${esc(c.dica)}</small>` : ''}${erro(c.key)}${nota(c.key)}</label>`;
  }
  const marca = (attrs, marcado, texto) => `<label class="marca"><input type="checkbox" ${attrs}${marcado ? ' checked' : ''}${travado()}> <span>${esc(texto)}</span></label>`;

  function dependentes() {
    if (dados.hasDependents !== 'Sim') return '';
    const inp = (p, i, k, l, t = 'text') => `<label for="d-${i}-${k}"><span>${l}</span><input id="d-${i}-${k}" type="${t}" value="${esc(p[k])}" maxlength="250" data-dep="${i}" data-k="${k}"${travado()}${invalido(`dependente-${i}-${k}`)}>${erro(`dependente-${i}-${k}`)}</label>`;
    return `<div class="bloco">${erro('dependents')}${nota('dependents')}${dados.dependents.map((p, i) => `<fieldset><legend>Dependente ${i + 1}</legend><div class="campos">${inp(p, i, 'name', 'Nome completo')}${inp(p, i, 'birth', 'Data de nascimento', 'date')}${inp(p, i, 'cpf', 'CPF')}${inp(p, i, 'relationship', 'Parentesco')}</div><div class="marcas">${FINALIDADES.map(([k, l]) => marca(`data-dep="${i}" data-k="${k}"`, p[k], l)).join('')}</div>${erro(`dependente-${i}-purpose`)}${editavel() ? `<button type="button" class="link-acao perigo" data-remover="${i}">Remover dependente ${i + 1}</button>` : ''}</fieldset>`).join('')}${editavel() && dados.dependents.length < 20 ? '<button type="button" class="btn btn-contorno btn-peq" data-acao="dependente">Adicionar dependente</button>' : ''}</div>`;
  }
  function jornada() {
    return `<h3>Horário de trabalho</h3><p class="nota">Desmarque os dias sem expediente. Informe os dois horários do intervalo quando houver.${editavel() ? ' <button type="button" class="link-acao" data-acao="copiar">Copiar os horários de segunda para os outros dias de trabalho</button>' : ''}</p>${erro('schedule')}${nota('schedule')}<div class="jornada">${dados.schedule.map((r, i) => `<fieldset><legend>${esc(r.day)}</legend>${marca(`id="dia-${i}" data-dia="${i}" data-k="working"`, r.working, 'Dia de trabalho')}${r.working ? `<div class="horas">${HORARIOS.map(([k, l]) => `<label for="h-${i}-${k}"><span>${l}</span><input id="h-${i}-${k}" type="time" value="${esc(r[k])}" data-dia="${i}" data-k="${k}"${travado()}></label>`).join('')}</div>${marca(`data-dia="${i}" data-k="overnight"`, r.overnight, 'Saída no dia seguinte')}${erro('jornada-' + i)}` : ''}</fieldset>`).join('')}</div>
    <h3>Checklist de documentos</h3><p class="nota">Marque os documentos que já preparou. O checklist não envia anexos; a entrega e as assinaturas são combinadas com a equipe. Os nomes informados aqui não são assinatura digital.</p>${nota('documents')}${documentos.map((g, i) => `<details class="grupo-doc"${i === 0 ? ' open' : ''}><summary>${gruposDocumentos[i]}</summary>${g.map(d => marca(`data-doc="${esc(d)}"`, dados.documents.includes(d), d)).join('')}</details>`).join('')}
    <div class="confirmar">${marca('data-confirmar', dados.confirmed, 'Conferi as informações preenchidas e estou pronto(a) para encaminhá-las à análise da Hiper.')}${erro('confirmed')}</div>`;
  }

  function pintar() {
    if (fim) return;
    const s = secoes[etapa], n = Object.keys(erros).length;
    const foco = el.contains(document.activeElement) ? document.activeElement.id : '';
    const abertos = [...el.querySelectorAll('details[open] > summary')].map(x => x.textContent);
    el.innerHTML = `<div class="ficha">
      ${reg.protocol ? `<div class="ficha-id"><strong>${esc(reg.protocol)}</strong><span>${esc(dados.workerName || 'Colaborador ainda não informado')}</span>${reg.employer ? `<small>${esc(reg.employer.company)} · ${formatarCnpj(reg.employer.cnpj)}</small>` : ''}</div>` : ''}
      <div class="ficha-barra">${modo === 'previa' ? selo('em_preenchimento', 'Prévia do modelo') : selo(reg.status, situacoes[reg.status])}<span class="ficha-salvo" role="status"></span></div>
      ${reg.reason ? `<aside class="ficha-motivo"><h3>Correção necessária</h3><p>${esc(reg.reason)}</p>${editavel() ? '<p>Corrija as informações indicadas e envie novamente. O histórico é preservado.</p>' : ''}</aside>` : ''}
      <nav class="ficha-etapas" aria-label="Etapas da ficha">${secoes.map((x, i) => `<button type="button" data-etapa="${i}"${i === etapa ? ' aria-current="step"' : ''}${Object.keys(erros).some(k => etapaDo(k) === i) ? ' class="com-erro"' : ''}><span>${i + 1}</span>${esc(x.titulo)}</button>`).join('')}</nav>
      <section class="ficha-painel"><span class="eyebrow">Etapa ${etapa + 1} de ${secoes.length}</span><h2>${esc(s.titulo)}</h2><p>${esc(s.descricao)}</p>${editavel() ? '<p class="nota">* Necessário para enviar. Você pode salvar sem completar tudo.</p>' : ''}
      ${n ? `<p class="aviso aviso-erro" role="alert">${n === 1 ? 'Há 1 campo' : `Há ${n} campos`} para conferir. As etapas com pendência estão marcadas.</p>` : ''}
      <div class="campos">${s.campos.filter(c => visivel(c, dados)).map(campo).join('')}</div>${etapa === 4 ? dependentes() : ''}${etapa === 5 ? jornada() : ''}</section>
      <div class="ficha-acoes">${etapa ? '<button type="button" class="btn btn-contorno btn-peq" data-acao="anterior">Anterior</button>' : ''}${editavel() ? '<button type="button" class="btn btn-contorno btn-peq" data-acao="salvar">Salvar rascunho</button>' : ''}${modo !== 'previa' ? '<button type="button" class="btn btn-contorno btn-peq" data-acao="imprimir">Imprimir / PDF</button>' : ''}${etapa < 5 ? '<button type="button" class="btn btn-wa btn-peq" data-acao="proxima">Próxima etapa</button>' : editavel() ? `<button type="button" class="btn btn-wa btn-peq" data-acao="enviar">${reg.status === 'rejeitado' ? 'Reenviar para análise' : 'Enviar para análise'}</button>` : ''}</div>
      <p class="aviso aviso-${msgTipo}" role="status" data-msg${msg ? '' : ' hidden'}>${esc(msg)}</p>
      ${reg.history?.length ? `<details class="historico"><summary>Histórico de envios e análises (${reg.history.length})</summary>${reg.history.map(h => `<article><strong>${esc(situacoes[h.status])}</strong> <small>${quando(h.at)} · ${esc(h.actor)}</small>${h.reason ? `<p>${esc(h.reason)}</p>` : ''}${Object.entries(h.notes || {}).map(([k, v]) => `<p>${esc(rotulos[k] || k)}: ${esc(v)}</p>`).join('')}</article>`).join('')}</details>` : ''}
    </div>`;
    el.querySelectorAll('details > summary').forEach(x => { if (abertos.includes(x.textContent)) x.parentNode.open = true; });
    if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
    estadoSalvo();
  }
  function estadoSalvo() {
    const x = el.querySelector('.ficha-salvo');
    if (x) x.textContent = modo === 'previa' ? '' : ocupado ? 'Salvando…' : sujo ? 'Alterações ainda não salvas' : reg.updated ? 'Último salvamento: ' + quando(reg.updated) : '';
  }
  function dizer(t, tipo = 'info') {
    msg = t; msgTipo = tipo;
    const x = el.querySelector('[data-msg]');
    if (x) { x.textContent = t; x.hidden = !t; x.className = 'aviso aviso-' + tipo; }
  }
  function mudou(repintar) {
    geracao++; sujo = true; pausado = false;
    if (msgTipo === 'info') dizer('');
    agendar();
    if (repintar) pintar(); else estadoSalvo();
  }
  function agendar() { clearTimeout(timer); if (editavel() && !pausado) timer = setTimeout(salvar, 1300); }

  async function salvar() {
    if (fim || ocupado || !editavel()) return;
    clearTimeout(timer); ocupado = true; estadoSalvo();
    const g = geracao;
    try {
      const r = await api('fichas/' + reg.id, { metodo: 'PUT', dados: { revision: reg.revision, data: dados } });
      reg = r; if (g === geracao) sujo = false;
      dizer('Rascunho salvo às ' + new Date().toLocaleTimeString('pt-BR', { timeStyle: 'short' }) + '.');
    } catch (e) {
      pausado = true;
      dizer(e.message + ' O que você digitou continua nesta tela.', 'erro');
    } finally { ocupado = false; estadoSalvo(); if (sujo && !pausado) agendar(); }
  }
  async function enviar() {
    if (ocupado) { dizer('Aguarde o salvamento terminar e toque em enviar de novo.'); return; }
    erros = validarFicha(dados);
    const ks = Object.keys(erros);
    if (ks.length) { etapa = Math.min(...ks.map(etapaDo)); dizer('Confira os campos sinalizados antes de enviar.', 'erro'); pintar(); subir(); return; }
    if (!window.confirm('Enviar esta ficha para análise? A edição fica bloqueada até a equipe concluir ou pedir correções.')) return;
    clearTimeout(timer); ocupado = true; estadoSalvo();
    try {
      reg = await api(`fichas/${reg.id}/enviar`, { metodo: 'POST', dados: { revision: reg.revision, data: dados } });
      dados = structuredClone(reg.data); sujo = false; ocupado = false;
      dizer('Ficha enviada. Acompanhe a situação por aqui.', 'ok'); pintar(); subir(); aoAtualizar?.(reg);
    } catch (e) {
      ocupado = false; pausado = true;
      if (e.campos) { erros = e.campos; etapa = Math.min(...Object.keys(erros).map(etapaDo)); }
      dizer(e.message, 'erro'); pintar();
    }
  }
  const subir = () => el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  function ir(n) { etapa = n; pintar(); subir(); }

  function atualizar(t) {
    const v = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.campo) {
      const k = t.dataset.campo; dados[k] = v; delete erros[k];
      if (k === 'hasDependents' && v === 'Sim' && !dados.dependents.length) dados.dependents.push(novoDependente());
      return t.tagName === 'SELECT';
    }
    if (t.dataset.dep !== undefined) { dados.dependents[t.dataset.dep][t.dataset.k] = v; delete erros[`dependente-${t.dataset.dep}-${t.dataset.k}`]; if (t.type === 'checkbox') delete erros[`dependente-${t.dataset.dep}-purpose`]; return false; }
    if (t.dataset.dia !== undefined) { dados.schedule[t.dataset.dia][t.dataset.k] = v; delete erros['jornada-' + t.dataset.dia]; delete erros.schedule; return t.dataset.k === 'working'; }
    if (t.dataset.doc) { dados.documents = v ? [...dados.documents, t.dataset.doc] : dados.documents.filter(d => d !== t.dataset.doc); return false; }
    if ('confirmar' in t.dataset) { dados.confirmed = v; delete erros.confirmed; return false; }
    return false;
  }
  const novoDependente = () => ({ name: '', birth: '', cpf: '', relationship: '', family: false, ir: false, health: false });

  const aoDigitar = e => {
    // listas e caixas de seleção respondem a 'change'; os demais campos, a 'input'
    const escolha = e.target.tagName === 'SELECT' || e.target.type === 'checkbox';
    if (!editavel() || (e.type === 'change') !== escolha) return;
    const repintar = atualizar(e.target);
    // mudar qualquer dado exige conferir de novo
    if (!('confirmar' in e.target.dataset) && dados.confirmed) {
      dados.confirmed = false;
      const x = el.querySelector('[data-confirmar]'); if (x) x.checked = false;
    }
    mudou(repintar);
  };
  const aoSair = e => { // confere o campo ao sair dele
    const k = e.target.dataset?.campo;
    if (!k || !editavel()) return;
    const tinha = erros[k], agora = validarFicha(dados)[k];
    if (agora && String(dados[k] ?? '').trim()) erros[k] = agora; else delete erros[k];
    if (tinha !== erros[k]) {
      const lab = e.target.closest('label'); lab.querySelector('.campo-erro')?.remove();
      e.target.toggleAttribute('aria-invalid', !!erros[k]);
      if (erros[k]) e.target.insertAdjacentHTML('afterend', erro(k));
    }
  };
  const aoClicar = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.etapa !== undefined) return ir(+b.dataset.etapa);
    if (b.dataset.remover !== undefined) { dados.dependents.splice(+b.dataset.remover, 1); erros = {}; dados.confirmed = false; return mudou(true); }
    switch (b.dataset.acao) {
      case 'anterior': return ir(etapa - 1);
      case 'proxima': return ir(etapa + 1);
      case 'salvar': pausado = false; return salvar();
      case 'enviar': return enviar();
      case 'imprimir': return imprimir({ ...reg, data: dados });
      case 'dependente': dados.dependents.push(novoDependente()); dados.confirmed = false; return mudou(true);
      case 'copiar': {
        const m = dados.schedule[0];
        dados.schedule.forEach((r, i) => { if (i && r.working) Object.assign(r, { start: m.start, breakOut: m.breakOut, back: m.back, end: m.end, overnight: m.overnight }); });
        dados.confirmed = false; return mudou(true);
      }
    }
  };
  const guarda = e => { if (sujo) { e.preventDefault(); e.returnValue = ''; } };
  el.addEventListener('input', aoDigitar); el.addEventListener('change', aoDigitar); el.addEventListener('focusout', aoSair); el.addEventListener('click', aoClicar);
  window.addEventListener('beforeunload', guarda);
  pintar();
  return {
    get sujo() { return sujo; },
    async encerrar() { if (sujo && editavel()) await salvar(); if (sujo && !window.confirm('Há alterações não salvas. Sair mesmo assim?')) return false; this.descartar(); return true; },
    descartar() {
      fim = true; clearTimeout(timer);
      el.removeEventListener('input', aoDigitar); el.removeEventListener('change', aoDigitar); el.removeEventListener('focusout', aoSair); el.removeEventListener('click', aoClicar);
      window.removeEventListener('beforeunload', guarda);
    },
  };
}

// Versão para papel ou PDF, com espaço para assinaturas.
export function imprimir(reg) {
  const d = reg.data, v = c => (c.type === 'date' ? dataBR(d[c.key]) : d[c.key]) || '—';
  const tab = ls => `<table>${ls.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`;
  const fins = p => FINALIDADES.filter(([k]) => p[k]).map(x => x[1]).join(', ');
  let x = document.getElementById('impressao');
  if (!x) { x = document.createElement('div'); x.id = 'impressao'; document.body.appendChild(x); }
  x.innerHTML = `<h1>Ficha de admissão — Hiper Contábil</h1><p>${esc(reg.protocol)} · ${esc(situacoes[reg.status])} · ${quando(reg.updated)}</p>
    ${reg.employer ? `<p>${esc(reg.employer.company)} · CNPJ ${formatarCnpj(reg.employer.cnpj)}</p>` : ''}
    ${secoes.map((s, i) => `<h2>${esc(s.titulo)}</h2>${tab(s.campos.filter(c => visivel(c, d)).map(c => [c.label, v(c)]))}${i === 4 && d.dependents.length ? tab(d.dependents.map((p, n) => [`Dependente ${n + 1}`, `${p.name} · ${dataBR(p.birth)} · CPF ${p.cpf} · ${p.relationship} · ${fins(p)}`])) : ''}`).join('')}
    <h2>Horário de trabalho</h2>${tab(d.schedule.filter(r => r.working).map(r => [r.day, `${r.start} às ${r.end}${r.overnight ? ' (dia seguinte)' : ''}${r.breakOut ? ` · intervalo ${r.breakOut} às ${r.back}` : ''}`]))}
    <h2>Documentos preparados</h2><p>${esc(d.documents.join('; ') || 'Nenhum marcado')}</p>
    <div class="assinaturas"><span>Empresa</span><span>Trabalhador(a)</span></div>`;
  window.print();
}
