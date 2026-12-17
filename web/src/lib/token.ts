// JWT хранится в localStorage (ТЗ 8.1): не пишется в консоль и не попадает в адрес страницы.
const KEY = 'ta.token';

export const getToken = (): string | null => localStorage.getItem(KEY);
export const setToken = (token: string) => localStorage.setItem(KEY, token);
export const clearToken = () => localStorage.removeItem(KEY);
