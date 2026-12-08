-- 00_conferir.sql
-- SÓ LEITURA: não muda nada no banco.
-- Rode no SQL Editor do Supabase e cole o resultado (uma linha) na conversa com o Claude.
-- Mostra os tipos das colunas de id, se o RLS está ligado em cada tabela e as regras de acesso existentes.

select
  (select json_agg(json_build_object(
            'tabela', c.table_name, 'coluna', c.column_name,
            'tipo', c.data_type, 'padrao', c.column_default)
          order by c.table_name, c.column_name)
     from information_schema.columns c
    where c.table_schema = 'public'
      and (c.column_name in ('id', 'status', 'total_value') or c.column_name like '%\_id')
  ) as colunas,
  (select json_agg(json_build_object('tabela', t.tablename, 'rls', t.rowsecurity) order by t.tablename)
     from pg_tables t
    where t.schemaname = 'public'
  ) as tabelas,
  (select json_agg(json_build_object(
            'tabela', p.tablename, 'regra', p.policyname, 'acao', p.cmd,
            'quem', p.roles, 'usando', p.qual, 'checa', p.with_check)
          order by p.tablename, p.policyname)
     from pg_policies p
    where p.schemaname = 'public'
  ) as regras,
  (select count(*) from auth.users) as usuarios;
