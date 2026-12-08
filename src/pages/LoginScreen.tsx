import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Button, Field } from '../components/ui';
import { inputClass } from '../components/ui/styles';

const traduzir = (msg: string) => {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/banned|disabled/i.test(msg)) return 'Seu acesso está desativado. Fale com o responsável da LVC.';
  if (/network|fetch/i.test(msg)) return 'Sem internet. Verifique a conexão e tente de novo.';
  return msg;
};

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError(traduzir(error.message));
    setLoading(false);
  };

  return (
    <div className="min-h-[100dvh] bg-hero flex flex-col justify-center items-center px-4 py-10 relative overflow-hidden">
      <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-primary/25 blur-3xl pointer-events-none" />
      <div className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full bg-gold/15 blur-3xl pointer-events-none" />

      <div className="relative text-center mb-6">
        <img src="/logo-app.png" alt="" className="w-24 h-24 mx-auto rounded-3xl" />
        <h1 className="text-2xl font-bold mt-3 tracking-tight">
          <span className="text-white">LVC</span> <span className="text-primary">ELÉTRICA</span>
        </h1>
        <p className="text-hero-muted text-sm mt-1">Sistema da equipe</p>
      </div>

      <div className="relative w-full max-w-sm bg-surface rounded-3xl p-5 shadow-2xl">
        {error && (
          <div className="bg-expense-soft text-expense p-3.5 rounded-2xl flex items-start gap-2.5 mb-4">
            <AlertCircle size={20} className="shrink-0 mt-px" />
            <span className="text-base">{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <Field label="E-mail">
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className={inputClass}
              required
            />
          </Field>

          <Field label="Senha">
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Sua senha"
                className={`${inputClass} pr-24`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(s => !s)}
                className="absolute right-1 top-1/2 -translate-y-1/2 h-10 px-3 rounded-xl text-sm font-medium text-accent flex items-center gap-1"
              >
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />} {showPass ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </Field>

          <Button type="submit" disabled={loading}>
            {loading ? (
              <span className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn size={20} /> Entrar
              </>
            )}
          </Button>
        </form>
      </div>

      <p className="relative mt-6 text-hero-muted text-sm text-center">
        Acesso só para a equipe LVC.
        <br />
        Esqueceu a senha? Fale com o responsável.
      </p>
    </div>
  );
}
