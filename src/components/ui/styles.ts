// Utilitários de classe compartilhados pelos componentes da interface
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// Campo de texto padrão; letra de 16px evita o zoom automático do iPhone
const inputBase =
  'w-full h-12 px-4 rounded-2xl text-ink text-[16px] outline-none border focus:border-primary placeholder:text-muted disabled:opacity-60';
export const inputClass = `${inputBase} bg-surface-2 border-transparent`;

// Campo dentro de um bloco cinza (itens, circuitos): fundo claro com borda, para não sumir
export const inputCardClass = `${inputBase} bg-surface border-line`;

// Caixa de texto de várias linhas
const textareaBase =
  'w-full min-h-[96px] px-4 py-3 rounded-2xl text-ink text-[16px] outline-none border focus:border-primary placeholder:text-muted resize-y [field-sizing:content]';
export const textareaClass = `${textareaBase} bg-surface-2 border-transparent`;
export const textareaCardClass = `${textareaBase} bg-surface border-line`;
