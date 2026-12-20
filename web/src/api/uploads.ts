import { api, type Envelope } from './client';

export interface UploadedPhoto {
  url: string;
  variants: Record<string, string>;
}

/** Б-1: фото с компьютера. Сервер проверяет формат по содержимому и делает варианты 400, 800 и 1600 px в WebP. */
export async function uploadPhoto(file: File): Promise<UploadedPhoto> {
  const body = new FormData();
  body.append('file', file);
  // Большие фото с телефона по медленной сети грузятся дольше обычного запроса.
  const { data } = await api.post<Envelope<UploadedPhoto>>('/uploads', body, { timeout: 120_000 });
  return data.data!;
}
