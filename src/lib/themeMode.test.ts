import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyMode, getStoredMode, resolveMode, setStoredMode } from './themeMode';

describe('modo de apresentação', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-mode');
    document.documentElement.style.colorScheme = '';
    document.head.innerHTML = '<meta name="theme-color" content="#000000">';
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('usa escuro quando o valor guardado é inválido', () => {
    localStorage.setItem('cipherline_mode_v1', 'neon');
    expect(getStoredMode()).toBe('dark');
  });

  it('usa escuro quando o armazenamento local lança erro', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('indisponível'); });
    expect(getStoredMode()).toBe('dark');
  });

  it('não lança se não puder guardar o modo', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('indisponível'); });
    expect(() => setStoredMode('light')).not.toThrow();
  });

  it.each([
    ['dark', true, 'dark'],
    ['dark', false, 'dark'],
    ['light', true, 'light'],
    ['light', false, 'light'],
    ['auto', true, 'light'],
    ['auto', false, 'dark'],
  ] as const)('resolve %s com preferência clara=%s para %s', (mode, prefersLight, expected) => {
    expect(resolveMode(mode, prefersLight)).toBe(expected);
  });

  it('aplica o atributo data-mode e a cor do tema do navegador', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    const cleanup = applyMode('light');

    expect(document.documentElement.getAttribute('data-mode')).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#eceee9');
    cleanup();
  });
});
