-- Cópia das capas dos vídeos do Instagram. Os endereços que o Instagram entrega expiram em poucos dias,
-- então a sincronização baixa cada capa uma vez e o site a serve em /api/capa/<código>.
CREATE TABLE IF NOT EXISTS capas(
  shortcode TEXT PRIMARY KEY, tipo TEXT NOT NULL, dados TEXT NOT NULL, atualizado TEXT NOT NULL);
