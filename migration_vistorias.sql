-- =========================================================
-- MIGRATION: VISTORIA PRÉVIA E PRÉ-CADASTRO INTEGRADO
-- =========================================================

-- 1. Tabela principal de vistorias vinculadas às cotações
CREATE TABLE IF NOT EXISTS public.vistorias (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  association_id UUID NOT NULL REFERENCES public.associations(id) ON DELETE CASCADE,
  quote_id UUID NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  consultant_id UUID REFERENCES public.consultants(id) ON DELETE SET NULL,
  token_publico TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  preenchido_por TEXT DEFAULT 'associado',
  dados_associado JSONB NOT NULL DEFAULT '{}'::jsonb,
  dados_veiculo JSONB NOT NULL DEFAULT '{}'::jsonb,
  arquivos JSONB NOT NULL DEFAULT '[]'::jsonb,
  avarias JSONB NOT NULL DEFAULT '[]'::jsonb,
  termo_aceito BOOLEAN DEFAULT false,
  assinatura_data_url TEXT,
  observacoes_analise TEXT,
  concluida_em TIMESTAMPTZ,
  analisada_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_vistorias_quote_id ON public.vistorias(quote_id);
CREATE INDEX IF NOT EXISTS idx_vistorias_association_id ON public.vistorias(association_id);
CREATE INDEX IF NOT EXISTS idx_vistorias_token_publico ON public.vistorias(token_publico);

-- 2. Trigger de updated_at automático
CREATE OR REPLACE FUNCTION update_vistorias_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_vistorias_updated_at ON public.vistorias;
CREATE TRIGGER trigger_vistorias_updated_at
BEFORE UPDATE ON public.vistorias
FOR EACH ROW
EXECUTE FUNCTION update_vistorias_updated_at();

-- 3. RLS aberta seguindo o padrão multi-tenant da aplicação
ALTER TABLE public.vistorias ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso publico vistorias" ON public.vistorias;
CREATE POLICY "Acesso publico vistorias"
  ON public.vistorias
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- 4. Bucket de Storage para fotos e documentos da vistoria
INSERT INTO storage.buckets (id, name, public)
VALUES ('vistorias', 'vistorias', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Vistorias leitura publica" ON storage.objects;
CREATE POLICY "Vistorias leitura publica"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'vistorias');

DROP POLICY IF EXISTS "Vistorias upload publico" ON storage.objects;
CREATE POLICY "Vistorias upload publico"
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'vistorias');

DROP POLICY IF EXISTS "Vistorias update publico" ON storage.objects;
CREATE POLICY "Vistorias update publico"
  ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'vistorias');
