-- Estrutura do banco (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS posts(
  id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, category TEXT NOT NULL, date TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', cover TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'rascunho', version INTEGER NOT NULL DEFAULT 1, updated TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS posts_publicos ON posts(status, date);

CREATE TABLE IF NOT EXISTS videos(
  id TEXT PRIMARY KEY, shortcode TEXT NOT NULL UNIQUE, url TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '', thumbnail TEXT NOT NULL DEFAULT '', media_url TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'publicado', source TEXT NOT NULL DEFAULT 'manual',
  version INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS videos_publicos ON videos(status, date);

-- Equipe Hiper
CREATE TABLE IF NOT EXISTS staff(
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL, permissions TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1, hash TEXT NOT NULL, salt TEXT NOT NULL, principal INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL);
-- só pode existir um Master principal, criado no primeiro acesso
CREATE UNIQUE INDEX IF NOT EXISTS staff_principal ON staff(principal) WHERE principal = 1;

-- Empresas (portal do empregador). Entram como "pendente" e a Hiper libera.
CREATE TABLE IF NOT EXISTS clients(
  id TEXT PRIMARY KEY, cnpj TEXT NOT NULL UNIQUE, company TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendente', hash TEXT NOT NULL, salt TEXT NOT NULL, created TEXT NOT NULL,
  reset_hash TEXT NOT NULL DEFAULT '', reset_expires INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS sessions(
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, user TEXT NOT NULL, csrf TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(kind, user);
CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);

-- Fichas de admissão
CREATE TABLE IF NOT EXISTS admissions(
  id TEXT PRIMARY KEY, protocol TEXT NOT NULL UNIQUE, owner TEXT NOT NULL REFERENCES clients(id), data TEXT NOT NULL, worker TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, reason TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '{}',
  created TEXT NOT NULL, updated TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS admissions_owner ON admissions(owner, updated);
CREATE INDEX IF NOT EXISTS admissions_status ON admissions(status, updated);
CREATE TABLE IF NOT EXISTS admission_history(
  id INTEGER PRIMARY KEY, admission TEXT NOT NULL REFERENCES admissions(id), revision INTEGER NOT NULL, status TEXT NOT NULL,
  actor TEXT NOT NULL, reason TEXT NOT NULL, notes TEXT NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL, UNIQUE(admission, revision));
CREATE TABLE IF NOT EXISTS counters(name TEXT PRIMARY KEY, value INTEGER NOT NULL);
INSERT OR IGNORE INTO counters VALUES('admissao', 0);
