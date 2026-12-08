// Rota da Vercel: ações que só o dono pode fazer com as contas dos membros.
// Usa a chave service_role, que fica APENAS nas variáveis de ambiente da Vercel
// (SUPABASE_SERVICE_ROLE_KEY) e nunca vai para o navegador.
//
// Chamada pelo app com: POST /api/admin-users
//   Authorization: Bearer <token da sessão do dono>
//   Corpo JSON, um destes:
//     { "action": "create", "email": "...", "password": "...", "name": "..." }
//     { "action": "set_password", "userId": "...", "password": "..." }
//     { "action": "set_active", "userId": "...", "active": true | false }

import { createClient } from '@supabase/supabase-js';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

export async function POST(request: Request): Promise<Response> {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return json(500, { error: 'Servidor sem configuração do Supabase (SUPABASE_SERVICE_ROLE_KEY).' });
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1) Quem está chamando?
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Sessão não enviada.' });

  const { data: caller, error: callerError } = await admin.auth.getUser(token);
  if (callerError || !caller?.user) return json(401, { error: 'Sessão inválida. Entre de novo.' });

  // 2) É o dono e está ativo?
  const { data: profile } = await admin
    .from('profiles')
    .select('role, active')
    .eq('id', caller.user.id)
    .maybeSingle();
  if (!profile || profile.role !== 'owner' || !profile.active) {
    return json(403, { error: 'Só o dono pode fazer isso.' });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: 'Pedido inválido.' });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  const userId = typeof body.userId === 'string' ? body.userId : '';

  switch (body.action) {
    case 'create': {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!email || password.length < 6) {
        return json(400, { error: 'Informe o e-mail e uma senha com pelo menos 6 caracteres.' });
      }
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name },
      });
      if (error) return json(400, { error: traduzir(error.message) });
      // O gatilho do banco cria o perfil; garante o nome caso já exista.
      await admin.from('profiles').update({ name }).eq('id', data.user.id);
      return json(200, { ok: true, userId: data.user.id });
    }

    case 'set_password': {
      if (!userId || password.length < 6) {
        return json(400, { error: 'A nova senha precisa ter pelo menos 6 caracteres.' });
      }
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) return json(400, { error: traduzir(error.message) });
      return json(200, { ok: true });
    }

    case 'set_active': {
      if (!userId) return json(400, { error: 'Membro não informado.' });
      if (userId === caller.user.id) return json(400, { error: 'Você não pode desativar a sua própria conta.' });
      const active = body.active === true;
      const { error } = await admin.auth.admin.updateUserById(userId, {
        ban_duration: active ? 'none' : '876000h', // ~100 anos = bloqueado
      });
      if (error) return json(400, { error: traduzir(error.message) });
      await admin.from('profiles').update({ active }).eq('id', userId);
      return json(200, { ok: true });
    }

    default:
      return json(400, { error: 'Ação desconhecida.' });
  }
}

function traduzir(msg: string): string {
  if (/already.*registered|already exists/i.test(msg)) return 'Já existe uma conta com esse e-mail.';
  if (/password/i.test(msg)) return 'Senha não aceita. Use pelo menos 6 caracteres.';
  return msg;
}
