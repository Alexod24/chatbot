-- Activar la extensión pgvector para trabajar con embeddings
create extension if not exists vector;

-- ⚠️ IMPORTANTE: Si ya creaste la tabla antes, descomenta la siguiente línea para borrarla y recrearla con el tamaño correcto (768)
-- DROP TABLE IF EXISTS documents;

-- O ejecuta este comando para corregirla sin borrar datos:
-- ALTER TABLE documents ALTER COLUMN embedding TYPE vector(768);

-- Crear una tabla para guardar tus documentos (información de productos, manuales, etc.)
create table if not exists documents (
  id bigserial primary key,
  content text, -- El texto de la información (ej: "El precio del producto X es $10")
  embedding vector(768) -- El "significado" numérico del texto (Gemini usa 768 dimensiones)
);

-- Crear una función para buscar documentos similares
create or replace function match_documents (
  query_embedding vector(768),
  match_threshold float,
  match_count int
)
returns table (
  id bigint,
  content text,
  similarity float
)
language plpgsql
as $$
begin
  return query
  select
    documents.id,
    documents.content,
    1 - (documents.embedding <=> query_embedding) as similarity
  from documents
  where 1 - (documents.embedding <=> query_embedding) > match_threshold
  order by similarity desc
  limit match_count;
end;
$$;
