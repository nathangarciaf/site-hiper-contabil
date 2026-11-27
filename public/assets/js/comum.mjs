// Ajudas compartilhadas pelo portal das empresas e pelo painel da equipe.
const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => MAPA[c]);
export const quando = d => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
export const dataBR = d => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d.split('-').reverse().join('/') : '');
export const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Cliente da API. Guarda o CSRF da sessão e avisa quando ela expira.
export function criarApi(prefixo, aoExpirar) {
  let csrf = '';
  const api = async (rota, { metodo = 'GET', dados } = {}) => {
    let r, d = {};
    try {
      r = await fetch(prefixo + rota, {
        method: metodo, credentials: 'same-origin',
        headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: metodo === 'GET' ? undefined : JSON.stringify(dados || {}),
      });
    } catch { throw Error('Sem conexão com o servidor. Verifique a internet e tente de novo.'); }
    try { d = await r.json(); } catch { if (r.ok) throw Error('O servidor respondeu de forma inesperada. Tente de novo.'); }
    if (d.csrf) csrf = d.csrf;
    if (!r.ok) {
      if (r.status === 401 && csrf && aoExpirar && !/(^|\/)entrar$/.test(rota)) { csrf = ''; aoExpirar(); }
      throw Object.assign(Error(d.erro || 'Não foi possível concluir. Tente novamente.'), { status: r.status, campos: d.campos });
    }
    return d;
  };
  return api;
}
export function aviso(el, texto, tipo = 'info') {
  if (!el) return;
  el.textContent = texto; el.hidden = !texto; el.className = 'aviso aviso-' + tipo;
}
export const selo = (situacao, rotulo) => `<span class="selo selo-${esc(situacao)}">${esc(rotulo)}</span>`;
