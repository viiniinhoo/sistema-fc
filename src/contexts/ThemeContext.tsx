import React, { createContext, useContext, useEffect, useState } from 'react';

// Escolha do usuário: claro, escuro ou automático (segue o celular)
export type ThemeChoice = 'light' | 'dark' | 'auto';
type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;              // tema em uso agora
  choice: ThemeChoice;       // o que a pessoa escolheu
  setChoice: (c: ThemeChoice) => void;
  toggleTheme: () => void;
}

const KEY = '@LVCEletrica:theme';
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const systemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(() => {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' || saved === 'auto' ? saved : 'auto';
  });
  const [system, setSystem] = useState<Theme>(systemTheme);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystem(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme: Theme = choice === 'auto' ? system : choice;

  useEffect(() => {
    localStorage.setItem(KEY, choice);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [choice, theme]);

  const setChoice = (c: ThemeChoice) => setChoiceState(c);
  const toggleTheme = () => setChoiceState(theme === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider value={{ theme, choice, setChoice, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
}
