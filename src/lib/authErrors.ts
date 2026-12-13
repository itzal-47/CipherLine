export type PasswordRequirement = 'length' | 'uppercase' | 'number' | 'symbol';

export const getPasswordRequirements = (password: string): Record<PasswordRequirement, boolean> => ({
  length: password.length >= 8,
  uppercase: /[A-Z]/.test(password),
  number: /\d/.test(password),
  symbol: /[^a-zA-Z\d]/.test(password),
});

export const isPasswordStrongEnough = (password: string): boolean => {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z\d]/.test(password)) score++;
  return score >= 2;
};

export function translateAuthError(error: unknown): string {
  const candidate = error as { message?: unknown; name?: unknown; status?: unknown } | null;
  const message = typeof candidate?.message === 'string' ? candidate.message.toLowerCase() : '';
  const name = typeof candidate?.name === 'string' ? candidate.name.toLowerCase() : '';

  if (/invalid login credentials/.test(message)) return 'E-mail ou palavra-passe incorretos.';
  if (/user already registered|already registered/.test(message)) return 'Já existe uma conta com este e-mail.';
  if (/email not confirmed|email_not_confirmed/.test(message)) return 'Confirma o teu e-mail antes de entrar.';
  if (/rate limit|too many requests|for security purposes/.test(message) || candidate?.status === 429) {
    return 'Demasiadas tentativas. Espera um minuto e tenta outra vez.';
  }
  if (/fetch|network|failed to .*connect|load failed|offline/.test(`${name} ${message}`)) {
    return 'Sem ligação. Verifica a internet e tenta outra vez.';
  }
  return 'Algo correu mal. Tenta outra vez.';
}
