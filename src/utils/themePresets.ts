export type ThemeId = 'blue' | 'red' | 'emerald' | 'violet' | 'amber' | 'slate' | 'viptruck';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  colors: {
    primary: string; // Used for text-
    bg: string;      // Used for bg-
    gradientFrom: string; // Used for from-
    border: string;  // Used for border-
    shadow: string;  // Used for shadow-[rgba...]
    glowHex: string; // Used for dynamic hex glows outside Tailwind
  };
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  blue: {
    id: 'blue',
    name: 'Safira (Azul)',
    colors: {
      primary: 'text-blue-600',
      bg: 'bg-blue-600',
      gradientFrom: 'from-blue-500',
      border: 'border-blue-500/40',
      shadow: 'rgba(37,99,235,0.18)',
      glowHex: '#2563eb',
    }
  },
  red: {
    id: 'red',
    name: 'Rubi (Vermelho)',
    colors: {
      primary: 'text-red-600',
      bg: 'bg-red-600',
      gradientFrom: 'from-red-500',
      border: 'border-red-500/40',
      shadow: 'rgba(220,38,38,0.18)',
      glowHex: '#dc2626',
    }
  },
  emerald: {
    id: 'emerald',
    name: 'Esmeralda (Verde)',
    colors: {
      primary: 'text-emerald-600',
      bg: 'bg-emerald-600',
      gradientFrom: 'from-emerald-500',
      border: 'border-emerald-500/40',
      shadow: 'rgba(5,150,105,0.18)',
      glowHex: '#059669',
    }
  },
  violet: {
    id: 'violet',
    name: 'Ametista (Roxo)',
    colors: {
      primary: 'text-violet-600',
      bg: 'bg-violet-600',
      gradientFrom: 'from-violet-500',
      border: 'border-violet-500/40',
      shadow: 'rgba(124,58,237,0.18)',
      glowHex: '#7c3aed',
    }
  },
  amber: {
    id: 'amber',
    name: 'Topázio (Laranja/Ouro)',
    colors: {
      primary: 'text-amber-600',
      bg: 'bg-amber-600',
      gradientFrom: 'from-amber-500',
      border: 'border-amber-500/40',
      shadow: 'rgba(217,119,6,0.18)',
      glowHex: '#d97706',
    }
  },
  slate: {
    id: 'slate',
    name: 'Ônix (Preto/Prata)',
    colors: {
      primary: 'text-slate-700',
      bg: 'bg-slate-800',
      gradientFrom: 'from-slate-600',
      border: 'border-slate-400/50',
      shadow: 'rgba(71,85,105,0.18)',
      glowHex: '#334155',
    }
  },
  viptruck: {
    id: 'viptruck',
    name: 'Vip Truck (Vermelho)',
    colors: {
      primary: 'text-red-600',
      bg: 'bg-red-600',
      gradientFrom: 'from-red-500',
      border: 'border-red-600/40',
      shadow: 'rgba(220,38,38,0.20)',
      glowHex: '#dc2626',
    }
  }
};

// Hook/helper para não quebrar caso a cor do banco seja inválida
export const getThemeConfig = (themeId?: string | null): ThemeConfig => {
  if (themeId && THEMES[themeId as ThemeId]) {
    return THEMES[themeId as ThemeId];
  }
  return THEMES.blue; // Default se falhar
};
