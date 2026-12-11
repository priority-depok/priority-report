'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';
export type HeaderFontMode = 'sans' | 'serif';
export type TextComfortScale = 'normal' | 'large';

interface UIContextType {
  theme: ThemeMode;
  headerFont: HeaderFontMode;
  textScale: TextComfortScale;
  toggleTheme: () => void;
  toggleFont: () => void;
  setTextScale: (scale: TextComfortScale) => void;
}

const UIContext = createContext<UIContextType | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [headerFont, setHeaderFont] = useState<HeaderFontMode>('sans');
  const [textScale, setTextScaleState] = useState<TextComfortScale>('normal');

  useEffect(() => {
    const savedTheme = (localStorage.getItem('ui_theme') as ThemeMode) || 'light';
    const savedFont = (localStorage.getItem('ui_font') as HeaderFontMode) || 'sans';
    const savedScale = (localStorage.getItem('ui_scale') as TextComfortScale) || 'normal';

    setTheme(savedTheme);
    setHeaderFont(savedFont);
    setTextScaleState(savedScale);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('ui_theme', theme);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#171D29' : '#F2F5F9');
    }
  }, [theme]);

  useEffect(() => {
    document.body.classList.toggle('mode-serif', headerFont === 'serif');
    localStorage.setItem('ui_font', headerFont);
  }, [headerFont]);

  useEffect(() => {
    document.documentElement.classList.toggle('text-comfort-lg', textScale === 'large');
    localStorage.setItem('ui_scale', textScale);
  }, [textScale]);

  return (
    <UIContext.Provider
      value={{
        theme,
        headerFont,
        textScale,
        toggleTheme: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
        toggleFont: () => setHeaderFont((f) => (f === 'sans' ? 'serif' : 'sans')),
        setTextScale: (scale) => setTextScaleState(scale),
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside ThemeProvider');
  return ctx;
}