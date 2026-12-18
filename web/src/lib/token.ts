import { create } from 'zustand';

// JWT хранится в localStorage (ТЗ 8.1): не пишется в консоль и не попадает в адрес страницы.
const KEY = 'ta.token';

/** Срок токена из его же содержимого (exp, секунды). Подпись проверяет только сервер. */
export function expiresAt(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function readToken(): string | null {
  const token = localStorage.getItem(KEY);
  if (!token) return null;
  const exp = expiresAt(token);
  if (exp !== null && exp <= Date.now()) {
    localStorage.removeItem(KEY);
    return null;
  }
  return token;
}

/** Токен как состояние: шапка, калькулятор и кабинеты сразу видят вход и выход. */
export const useToken = create<{ token: string | null }>(() => ({ token: readToken() }));

export const getToken = (): string | null => useToken.getState().token;

export function setToken(token: string) {
  localStorage.setItem(KEY, token);
  useToken.setState({ token });
}

export function clearToken() {
  localStorage.removeItem(KEY);
  useToken.setState({ token: null });
}

// Вход или выход в другой вкладке.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) useToken.setState({ token: readToken() });
  });
}
