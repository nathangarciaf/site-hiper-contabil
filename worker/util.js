// Utilidades: respostas, senhas, sessões e limites de tentativas.
export class Erro extends Error {
  constructor(status, mensagem, extra = {}) { super(mensagem); this.status = status; this.extra = extra; }
}
export const json = (dados, status = 200, cabecalhos = {}) => new Response(JSON.stringify(dados), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cabecalhos },
});
export const agora = () => new Date().toISOString();
export const texto = (v, max, rotulo, obrigatorio = true) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (obrigatorio && !s) throw new Erro(400, `Informe ${rotulo}.`);
  if (s.length > max) throw new Erro(400, `Limite de ${max} caracteres para ${rotulo}.`);
  return s;
};
export const emailValido = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 200;
export const dataValida = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
export const diaSP = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(d);

const cod = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const deHex = s => Uint8Array.from(s.match(/../g) || [], x => parseInt(x, 16));
export const aleatorio = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', cod.encode(s)));
export function iguais(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Senhas: HMAC com o SEGREDO do servidor + PBKDF2-SHA256 (100 mil iterações, o máximo do Workers).
// Sem o SEGREDO, uma cópia do banco sozinha não permite testar senhas.
function segredo(env) {
  if (!env.SEGREDO || env.SEGREDO.length < 32) throw new Erro(500, 'Servidor sem configuração: defina o SEGREDO (mínimo de 32 caracteres).');
  return env.SEGREDO;
}
async function hmac(env, s) {
  const k = await crypto.subtle.importKey('raw', cod.encode(segredo(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, cod.encode(s));
}
async function hashSenha(env, senha, sal) {
  const base = await crypto.subtle.importKey('raw', await hmac(env, senha), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deHex(sal), iterations: 100000 }, base, 256));
}
export async function novaSenha(env, senha) {
  if (typeof senha !== 'string' || senha.length < 10 || senha.length > 128) throw new Erro(400, 'Use uma senha de 10 a 128 caracteres.');
  const salt = aleatorio(16);
  return { salt, hash: await hashSenha(env, senha, salt) };
}
export async function conferirSenha(env, conta, senha) {
  if (typeof senha !== 'string' || senha.length > 128) return false;
  // calcula mesmo sem conta, para o tempo de resposta não revelar quais existem
  const h = await hashSenha(env, senha, conta ? conta.salt : '00'.repeat(16));
  return !!conta && iguais(h, conta.hash);
}

// Base64 para guardar imagens no D1 como texto
export function paraBase64(buf) {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
export const deBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Cifra do token do Instagram guardado no banco
async function chaveAes(env) {
  return crypto.subtle.importKey('raw', await hmac(env, 'instagram-token'), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function cifrar(env, s) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return hex(iv) + ':' + hex(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveAes(env), cod.encode(s)));
}
export async function decifrar(env, s) {
  const [iv, c] = s.split(':');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deHex(iv) }, await chaveAes(env), deHex(c)));
}

export async function corpo(req, max = 300000) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw new Erro(415, 'Envie JSON.');
  const t = await req.text();
  if (t.length > max) throw new Erro(413, 'Conteúdo muito grande.');
  let d;
  try { d = JSON.parse(t); } catch { throw new Erro(400, 'JSON inválido.'); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Erro(400, 'Dados inválidos.');
  return d;
}
export function conferirOrigem(req) {
  const o = req.headers.get('origin');
  if (!o || o !== new URL(req.url).origin) throw new Erro(403, 'Origem não autorizada.');
}

// ---- Sessões (8 horas). O banco guarda só o resumo do identificador.
const DURACAO = 8 * 60 * 60 * 1000;
const NOMES = { staff: 'hiper_equipe', client: 'hiper_empresa' };
const cookie = (req, kind, valor, idade) => `${NOMES[kind]}=${valor}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${idade}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
const lerCookie = (req, kind) => (req.headers.get('cookie') || '').split(';').map(c => c.trim()).find(c => c.startsWith(NOMES[kind] + '='))?.slice(NOMES[kind].length + 1);

export async function abrirSessao(env, req, kind, user) {
  const id = aleatorio(), csrf = aleatorio();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(Date.now()),
    env.DB.prepare('DELETE FROM attempts WHERE until < ?').bind(Date.now()),
    env.DB.prepare('INSERT INTO sessions(id,kind,user,csrf,expires) VALUES(?,?,?,?,?)').bind(await sha256(id), kind, user, csrf, Date.now() + DURACAO),
  ]);
  return { csrf, cookie: cookie(req, kind, id, DURACAO / 1000) };
}
export async function lerSessao(env, req, kind) {
  const v = lerCookie(req, kind);
  if (!v) return null;
  return env.DB.prepare('SELECT * FROM sessions WHERE id=? AND kind=? AND expires>?').bind(await sha256(v), kind, Date.now()).first();
}
export async function fecharSessao(env, req, kind, sessao) {
  if (sessao) await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(sessao.id).run();
  return cookie(req, kind, '', 0);
}
export const derrubarSessoes = (env, kind, user) => env.DB.prepare('DELETE FROM sessions WHERE kind=? AND user=?').bind(kind, user);
export function conferirCsrf(req, sessao) {
  if (!iguais(req.headers.get('x-csrf-token') || '', sessao.csrf)) throw new Erro(403, 'Sessão inválida. Atualize a página e tente novamente.');
}

// ---- Limite de tentativas: janela de 15 minutos por endereço e por conta
const JANELA = 15 * 60 * 1000;
export async function limitar(env, chave, max) {
  const t = Date.now();
  const r = await env.DB.prepare(`INSERT INTO attempts(key,count,until) VALUES(?1,1,?2)
    ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<?3 THEN 1 ELSE count+1 END, until=CASE WHEN until<?3 THEN ?2 ELSE until END
    RETURNING count`).bind(chave, t + JANELA, t).first();
  if (r.count > max) throw new Erro(429, 'Muitas tentativas. Aguarde 15 minutos e tente novamente.');
}
export const limparLimite = (env, chave) => env.DB.prepare('DELETE FROM attempts WHERE key=?').bind(chave).run();
export const ip = req => req.headers.get('cf-connecting-ip') || 'local';

const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => MAPA[c]);
