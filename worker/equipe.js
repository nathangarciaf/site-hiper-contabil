// Equipe Hiper: primeiro acesso, login, colaboradores e permissões.
import { Erro, json, agora, texto, emailValido, novaSenha, conferirSenha, corpo, abrirSessao, lerSessao, fecharSessao, derrubarSessoes, conferirCsrf, limitar, limparLimite, ip, iguais, sha256 } from './util.js';

export const AREAS = ['posts', 'videos', 'forms'];
export const publica = u => ({
  id: u.id, name: u.name, email: u.email, role: u.role, active: !!u.active, principal: !!u.principal,
  permissions: u.role === 'master' ? [...AREAS] : JSON.parse(u.permissions),
});

// Confere sessão, conta ativa, CSRF e permissão. area: 'posts' | 'videos' | 'forms' | 'master' | null
export async function exigir(env, req, area) {
  const sessao = await lerSessao(env, req, 'staff');
  const u = sessao && await env.DB.prepare('SELECT * FROM staff WHERE id=? AND active=1').bind(sessao.user).first();
  if (!u) throw new Erro(401, 'Faça login para acessar esta área.');
  if (req.method !== 'GET') conferirCsrf(req, sessao);
  const conta = publica(u);
  if (area && conta.role !== 'master' && (area === 'master' || !conta.permissions.includes(area))) throw new Erro(403, 'Seu usuário não tem permissão para acessar esta área.');
  return { conta, sessao };
}

const existe = async env => !!(await env.DB.prepare('SELECT 1 FROM staff LIMIT 1').first());

export async function sessao(env, req) {
  const s = await lerSessao(env, req, 'staff');
  const u = s && await env.DB.prepare('SELECT * FROM staff WHERE id=? AND active=1').bind(s.user).first();
  return json({ configurado: await existe(env), autenticado: !!u, ...(u ? { csrf: s.csrf, conta: publica(u) } : {}) });
}

// Cria o Master principal uma única vez, com o código definido em CODIGO_INSTALACAO.
export async function primeiroAcesso(env, req) {
  await limitar(env, 'instalar:' + ip(req), 8);
  if (await existe(env)) throw new Erro(409, 'O administrador já foi cadastrado. Faça login.');
  const d = await corpo(req);
  if (!env.CODIGO_INSTALACAO || env.CODIGO_INSTALACAO.length < 12) throw new Erro(500, 'Servidor sem configuração: defina o CODIGO_INSTALACAO (mínimo de 12 caracteres).');
  if (typeof d.codigo !== 'string' || !iguais(await sha256(d.codigo.trim()), await sha256(env.CODIGO_INSTALACAO))) throw new Erro(403, 'Código de instalação incorreto.');
  const email = texto(d.email, 200, 'o e-mail').toLowerCase(), name = texto(d.name, 100, 'o nome');
  if (!emailValido(email)) throw new Erro(400, 'Informe um e-mail válido.');
  const { salt, hash } = await novaSenha(env, d.password);
  const id = crypto.randomUUID();
  const r = await env.DB.prepare("INSERT INTO staff(id,email,name,role,hash,salt,principal,created) VALUES(?,?,?,'master',?,?,1,?) ON CONFLICT DO NOTHING RETURNING *").bind(id, email, name, hash, salt, agora()).first();
  if (!r) throw new Erro(409, 'O administrador já foi cadastrado. Faça login.');
  const s = await abrirSessao(env, req, 'staff', id);
  return json({ autenticado: true, configurado: true, csrf: s.csrf, conta: publica(r) }, 201, { 'Set-Cookie': s.cookie });
}

export async function entrar(env, req) {
  await limitar(env, 'equipe-ip:' + ip(req), 20);
  const d = await corpo(req), email = texto(d.email, 200, 'o e-mail').toLowerCase();
  await limitar(env, 'equipe:' + email, 8);
  const u = await env.DB.prepare('SELECT * FROM staff WHERE email=? AND active=1').bind(email).first();
  if (!await conferirSenha(env, u, d.password)) throw new Erro(401, 'E-mail ou senha incorretos.');
  await limparLimite(env, 'equipe:' + email);
  const s = await abrirSessao(env, req, 'staff', u.id);
  return json({ autenticado: true, configurado: true, csrf: s.csrf, conta: publica(u) }, 200, { 'Set-Cookie': s.cookie });
}

export async function sair(env, req) {
  const s = await lerSessao(env, req, 'staff');
  if (s) conferirCsrf(req, s);
  return json({ ok: true }, 200, { 'Set-Cookie': await fecharSessao(env, req, 'staff', s) });
}

// Qualquer colaborador pode trocar a própria senha.
export async function trocarSenha(env, req) {
  const { conta } = await exigir(env, req, null);
  await limitar(env, 'equipe-senha:' + conta.id, 8);
  const d = await corpo(req);
  const u = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(conta.id).first();
  if (!await conferirSenha(env, u, d.atual)) throw new Erro(403, 'A senha atual está incorreta.');
  const { salt, hash } = await novaSenha(env, d.nova);
  await env.DB.batch([env.DB.prepare('UPDATE staff SET salt=?,hash=? WHERE id=?').bind(salt, hash, u.id), derrubarSessoes(env, 'staff', u.id)]);
  const s = await abrirSessao(env, req, 'staff', u.id);
  return json({ csrf: s.csrf }, 200, { 'Set-Cookie': s.cookie });
}

export async function usuarios(env, req, id) {
  const { conta } = await exigir(env, req, 'master');
  const listar = async () => ({ itens: (await env.DB.prepare('SELECT * FROM staff ORDER BY principal DESC, name').all()).results.map(publica) });
  if (req.method === 'GET') return json(await listar());
  if (!((req.method === 'POST' && !id) || (req.method === 'PUT' && id))) throw new Erro(405, 'Operação não permitida.');
  if (id === conta.id) throw new Erro(403, 'Peça a outro Master para alterar o seu próprio acesso.');
  const d = await corpo(req);
  const email = texto(d.email, 200, 'o e-mail').toLowerCase(), name = texto(d.name, 100, 'o nome');
  if (!emailValido(email) || !['master', 'restricted'].includes(d.role) || typeof d.active !== 'boolean' || !Array.isArray(d.permissions) || d.permissions.some(p => !AREAS.includes(p))) throw new Erro(400, 'Confira nome, e-mail, perfil e permissões.');
  const atual = id ? await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(id).first() : null;
  if (id && !atual) throw new Erro(404, 'Usuário não encontrado.');
  if (atual?.principal) throw new Erro(403, 'O administrador principal não pode ser alterado nesta tela.');
  if (await env.DB.prepare('SELECT 1 FROM staff WHERE email=? AND id<>?').bind(email, id || '').first()) throw new Erro(409, 'Este e-mail já está cadastrado.');
  const perms = JSON.stringify([...new Set(d.permissions)]);
  if (atual) {
    const senha = d.password ? await novaSenha(env, d.password) : { salt: atual.salt, hash: atual.hash };
    await env.DB.batch([
      env.DB.prepare('UPDATE staff SET email=?,name=?,role=?,active=?,permissions=?,salt=?,hash=? WHERE id=?').bind(email, name, d.role, d.active ? 1 : 0, perms, senha.salt, senha.hash, id),
      derrubarSessoes(env, 'staff', id),
    ]);
  } else {
    const senha = await novaSenha(env, d.password);
    await env.DB.prepare('INSERT INTO staff(id,email,name,role,active,permissions,salt,hash,created) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), email, name, d.role, d.active ? 1 : 0, perms, senha.salt, senha.hash, agora()).run();
  }
  return json(await listar(), atual ? 200 : 201);
}
