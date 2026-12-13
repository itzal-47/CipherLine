import { describe, expect, it } from 'vitest';
import { getPasswordRequirements, isPasswordStrongEnough, translateAuthError } from './authErrors';

describe('translateAuthError', () => {
  it.each([
    ['Invalid login credentials', 'E-mail ou palavra-passe incorretos.'],
    ['User already registered', 'Já existe uma conta com este e-mail.'],
    ['Email not confirmed', 'Confirma o teu e-mail antes de entrar.'],
    ['For security purposes, please wait', 'Demasiadas tentativas. Espera um minuto e tenta outra vez.'],
    ['Too many requests', 'Demasiadas tentativas. Espera um minuto e tenta outra vez.'],
    ['Failed to fetch', 'Sem ligação. Verifica a internet e tenta outra vez.'],
    ['Unrecognised error', 'Algo correu mal. Tenta outra vez.'],
  ])('translates %s', (message, expected) => {
    expect(translateAuthError({ message })).toBe(expected);
  });
});

describe('password requirements', () => {
  it('reports each requirement independently', () => {
    expect(getPasswordRequirements('Example1!')).toEqual({ length: true, uppercase: true, number: true, symbol: true });
    expect(getPasswordRequirements('lower')).toEqual({ length: false, uppercase: false, number: false, symbol: false });
  });

  it('preserves the existing minimum strength rule of two requirements', () => {
    expect(isPasswordStrongEnough('12345678')).toBe(true);
    expect(isPasswordStrongEnough('ABCDEFGH')).toBe(false);
    expect(isPasswordStrongEnough('lowercase')).toBe(false);
  });
});
