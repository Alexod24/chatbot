-- Activar la extensión pgvector para trabajar con embeddings
create extension if not exists vector;
create extension if not exists "uuid-ossp";

-- 1. Tabla de Tenantes (Clientes)
create table if not exists tenants (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  ai_instructions text, -- Obsoleto, usar config
  config jsonb default '{}', -- NUEVO: Para personalidad, emojis, etc.
  whatsapp_session_name text unique, -- Para LocalAuth
  created_at timestamp with time zone default now()
);

-- 2. Tabla para tus documentos (información de productos, manuales, etc.)
create table if not exists documents (
  id bigserial primary key,
  tenant_id uuid references tenants(id),
  content text, -- El texto de la información (ej: "El precio del producto X es $10")
  embedding vector(768) -- El "significado" numérico del texto (Gemini usa 768 dimensiones)
);

-- 3. Tabla para historial de mensajes (Persistencia)
create table if not exists messages (
  id bigserial primary key,
  tenant_id uuid references tenants(id),
  chat_id text not null, -- Número de WhatsApp del usuario final
  role text not null, -- 'user' o 'assistant'
  content text not null,
  created_at timestamp with time zone default now()
);

-- 4. Función para buscar documentos similares filtrando por cliente
create or replace function match_documents (
  query_embedding vector(768),
  match_threshold float,
  match_count int,
  p_tenant_id uuid -- Filtro por cliente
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
  where documents.tenant_id = p_tenant_id
    and 1 - (documents.embedding <=> query_embedding) > match_threshold
  order by similarity desc
  limit match_count;
end;
$$;

