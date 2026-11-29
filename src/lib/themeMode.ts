export type ThemeMode = 'dark' | 'light' | 'auto';
export type ResolvedThemeMode = 'dark' | 'light';

const STORAGE_KEY = 'cipherline_mode_v1';
const DARK_THEME_COLOR = '#090a0f';
const LIGHT_THEME_COLOR = '#eceee9';

export function getStoredMode(): ThemeMode {
  try {
    const mode = localStorage.getItem(STORAGE_KEY);
    return mode === 'dark' || mode === 'light' || mode === 'auto' ? mode : 'dark';
  } catch {
    return 'dark';
  }
}

export function setStoredMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // A indisponibilidade do armazenamento não deve impedir a alteração visual.
  }
}

export function resolveMode(mode: ThemeMode, prefersLight: boolean): ResolvedThemeMode {
  if (mode === 'auto') return prefersLight ? 'light' : 'dark';
  return mode;
}

function getPrefersLight(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches;
  } catch {
    return false;
  }
}

function updateDocument(mode: ThemeMode, prefersLight: boolean): void {
  const resolved = resolveMode(mode, prefersLight);
  const root = document.documentElement;
  root.setAttribute('data-mode', resolved);
  root.style.colorScheme = resolved;

  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.content = resolved === 'light' ? LIGHT_THEME_COLOR : DARK_THEME_COLOR;
  }
}

let removePreferenceListener: (() => void) | null = null;

export function applyMode(mode: ThemeMode): () => void {
  removePreferenceListener?.();
  removePreferenceListener = null;

  updateDocument(mode, getPrefersLight());

  if (mode === 'auto') {
    try {
      const query = window.matchMedia('(prefers-color-scheme: light)');
      const onPreferenceChange = (event: MediaQueryListEvent) => updateDocument('auto', event.matches);
      query.addEventListener('change', onPreferenceChange);
      removePreferenceListener = () => query.removeEventListener('change', onPreferenceChange);
    } catch {
      // Navegadores sem matchMedia mantêm o modo escuro como alternativa.
    }
  }

  return () => {
    removePreferenceListener?.();
    removePreferenceListener = null;
  };
}
