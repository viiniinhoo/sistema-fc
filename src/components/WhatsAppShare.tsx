import { useCallback, useState } from 'react';
import { Copy, MessageCircle, Send } from 'lucide-react';
import { useToast } from '../contexts/UIContext';
import { Button, Sheet } from './ui';
import { textareaClass } from './ui/styles';

/**
 * Painel "Enviar no WhatsApp": mostra a mensagem pronta, deixa editar,
 * e abre o WhatsApp (a pessoa escolhe o grupo) ou copia o texto.
 * Uso: const [share, shareElement] = useWhatsAppShare(); share(texto); ... {shareElement}
 */
export function useWhatsAppShare(): [(text: string) => void, React.ReactNode] {
  const showToast = useToast();
  const [text, setText] = useState<string | null>(null);

  const share = useCallback((t: string) => setText(t), []);
  const close = () => setText(null);

  const open = () => {
    if (!text) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    close();
  };

  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Texto copiado. É só colar no grupo.', 'success');
      close();
    } catch {
      showToast('Não consegui copiar. Selecione o texto e copie.', 'error');
    }
  };

  const element = (
    <Sheet
      open={text !== null}
      onClose={close}
      title="Enviar no WhatsApp"
      footer={
        <div className="flex gap-2.5">
          <Button variant="secondary" full={false} onClick={copy} className="shrink-0">
            <Copy size={20} /> Copiar
          </Button>
          <Button onClick={open} className="bg-[#1fa855]! text-white!">
            <Send size={20} /> Abrir no WhatsApp
          </Button>
        </div>
      }
    >
      <p className="text-sm text-muted mb-2">Confira e mude o que quiser antes de enviar. No WhatsApp, escolha o grupo.</p>
      <textarea
        value={text ?? ''}
        onChange={e => setText(e.target.value)}
        rows={11}
        className={`${textareaClass} text-[15px] leading-relaxed`}
      />
    </Sheet>
  );

  return [share, element];
}

/** Botão padrão "Enviar no WhatsApp" (verde, com ícone). */
export function WhatsAppButton({ onClick, label = 'Enviar no WhatsApp', size = 'lg' }: { onClick: () => void; label?: string; size?: 'lg' | 'md' }) {
  return (
    <Button variant="outline" size={size} onClick={onClick} className="text-[#1fa855]! border-[#1fa855]/40!">
      <MessageCircle size={20} /> {label}
    </Button>
  );
}
