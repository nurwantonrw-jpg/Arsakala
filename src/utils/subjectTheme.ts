export interface SubjectTheme {
  shortCode: string;
  accentHex: string;
  cardClass: string;
  headerTintClass: string;
  codeTextClass: string;
  ringHoverClass: string;
}

const DEFAULT_THEME: SubjectTheme = {
  shortCode: 'MAPEL',
  accentHex: '#475569',
  cardClass: 'border-slate-200 dark:border-slate-800',
  headerTintClass: 'bg-slate-50/70 dark:bg-slate-900/60',
  codeTextClass: 'text-slate-700 dark:text-slate-300',
  ringHoverClass: 'hover:border-slate-300 dark:hover:border-slate-700',
};

export function getSubjectTheme(subjectCode?: string, subjectName?: string): SubjectTheme {
  const key = `${subjectCode || ''} ${subjectName || ''}`.toLowerCase();

  if (key.includes('mat')) {
    return {
      shortCode: 'MAT',
      accentHex: '#1D4ED8',
      cardClass: 'border-blue-200/80 dark:border-blue-900/50',
      headerTintClass: 'bg-blue-50/55 dark:bg-blue-950/25',
      codeTextClass: 'text-blue-800 dark:text-blue-300',
      ringHoverClass: 'hover:border-blue-300 dark:hover:border-blue-700',
    };
  }

  if (key.includes('bind') || key.includes('bin-') || key.includes('indonesia')) {
    return {
      shortCode: 'BIN',
      accentHex: '#991B1B',
      cardClass: 'border-rose-200/80 dark:border-rose-900/50',
      headerTintClass: 'bg-rose-50/50 dark:bg-rose-950/25',
      codeTextClass: 'text-rose-800 dark:text-rose-300',
      ringHoverClass: 'hover:border-rose-300 dark:hover:border-rose-700',
    };
  }

  if (key.includes('ipas') || key.includes('alam') || key.includes('sosial')) {
    return {
      shortCode: 'IPAS',
      accentHex: '#15803D',
      cardClass: 'border-emerald-200/80 dark:border-emerald-900/50',
      headerTintClass: 'bg-emerald-50/55 dark:bg-emerald-950/25',
      codeTextClass: 'text-emerald-800 dark:text-emerald-300',
      ringHoverClass: 'hover:border-emerald-300 dark:hover:border-emerald-700',
    };
  }

  if (key.includes('pkn') || key.includes('pp-') || key.includes('pancasila')) {
    return {
      shortCode: 'PP',
      accentHex: '#B45309',
      cardClass: 'border-amber-200/80 dark:border-amber-900/50',
      headerTintClass: 'bg-amber-50/55 dark:bg-amber-950/25',
      codeTextClass: 'text-amber-800 dark:text-amber-300',
      ringHoverClass: 'hover:border-amber-300 dark:hover:border-amber-700',
    };
  }

  if (key.includes('seni') || key.includes('sr-')) {
    return {
      shortCode: 'SENI',
      accentHex: '#7E22CE',
      cardClass: 'border-purple-200/80 dark:border-purple-900/50',
      headerTintClass: 'bg-purple-50/50 dark:bg-purple-950/25',
      codeTextClass: 'text-purple-800 dark:text-purple-300',
      ringHoverClass: 'hover:border-purple-300 dark:hover:border-purple-700',
    };
  }

  if (key.includes('inggris') || key.includes('bing')) {
    return {
      shortCode: 'ING',
      accentHex: '#4338CA',
      cardClass: 'border-indigo-200/80 dark:border-indigo-900/50',
      headerTintClass: 'bg-indigo-50/50 dark:bg-indigo-950/25',
      codeTextClass: 'text-indigo-800 dark:text-indigo-300',
      ringHoverClass: 'hover:border-indigo-300 dark:hover:border-indigo-700',
    };
  }

  if (key.includes('mulok') || key.includes('jawa') || key.includes('ml-')) {
    return {
      shortCode: 'JAWA',
      accentHex: '#92400E',
      cardClass: 'border-orange-200/80 dark:border-orange-900/50',
      headerTintClass: 'bg-orange-50/50 dark:bg-orange-950/25',
      codeTextClass: 'text-orange-800 dark:text-orange-300',
      ringHoverClass: 'hover:border-orange-300 dark:hover:border-orange-700',
    };
  }

  if (key.includes('kka') || key.includes('kod') || key.includes('artifisial')) {
    return {
      shortCode: 'KKA',
      accentHex: '#0E7490',
      cardClass: 'border-cyan-200/80 dark:border-cyan-900/50',
      headerTintClass: 'bg-cyan-50/55 dark:bg-cyan-950/25',
      codeTextClass: 'text-cyan-800 dark:text-cyan-300',
      ringHoverClass: 'hover:border-cyan-300 dark:hover:border-cyan-700',
    };
  }

  return DEFAULT_THEME;
}
