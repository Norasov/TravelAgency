import { expect, test } from '@playwright/test';
import { DEMO, loginResult } from './session';

const STAY = '90000000-0000-0000-0000-000000000001';
const TOUR = '40000000-0000-0000-0000-000000000001';

test('Б-8: координаты дома сохраняются и открывают карту; неполная пара отклоняется', async ({ page, request }) => {
  const { token } = await loginResult(request, DEMO.host);
  const headers = { Authorization: `Bearer ${token}` };
  const originalResponse = await request.get(`/api/v1/guesthouses/${STAY}`, { headers });
  expect(originalResponse.status()).toBe(200);
  const original = (await originalResponse.json()).data;
  const input = {
    destinationId: original.destinationId, name: original.name, nameEn: original.nameEn,
    description: original.description, descriptionEn: original.descriptionEn,
    address: original.address, phone: original.phone, imageUrl: original.imageUrl,
    breakfastIncluded: original.breakfastIncluded, isActive: original.isActive,
    latitude: original.latitude, longitude: original.longitude,
  };
  const update = (body: object) => request.put(`/api/v1/guesthouses/${STAY}`, { headers, data: body });
  const invalid = await update({ ...input, latitude: 38.5, longitude: null });
  expect(invalid.status()).toBe(400);

  try {
    const saved = await update({ ...input, latitude: 38.56789, longitude: 71.12345 });
    expect(saved.status()).toBe(200);
    await page.goto(`/stays/${STAY}`);
    await expect(page.getByRole('link', { name: 'Открыть на карте' })).toHaveAttribute('href', /38\.56789.*71\.12345/);
  } finally {
    const restored = await update(input);
    expect(restored.status()).toBe(200);
  }
});

test('Б-8: координаты точки сбора тура видны сотруднику, но скрыты в публичной карточке', async ({ request }) => {
  const { token } = await loginResult(request, DEMO.manager);
  const headers = { Authorization: `Bearer ${token}` };
  const sourceResponse = await request.get(`/api/v1/tours/${TOUR}`, { headers });
  expect(sourceResponse.status()).toBe(200);
  const source = (await sourceResponse.json()).data;
  const create = await request.post('/api/v1/tours', { headers, data: {
    title: `Тест координат ${Date.now()}`, destinationId: source.destinationId,
    hotelId: source.hotelId, tourType: source.tourType, nights: source.nights,
    basePrice: source.basePrice, basePriceCurrency: source.basePriceCurrency,
    meetingPoint: 'Тестовая точка', latitude: 38.56789, longitude: 68.78901,
  } });
  expect(create.status()).toBe(201);
  const id = (await create.json()).data.id;
  try {
    const manager = (await (await request.get(`/api/v1/tours/${id}`, { headers })).json()).data;
    expect(manager.latitude).toBe(38.56789);
    expect(manager.longitude).toBe(68.78901);
    const publicTour = (await (await request.get(`/api/v1/tours/${id}`)).json()).data;
    expect(publicTour.latitude).toBeNull();
    expect(publicTour.longitude).toBeNull();
    expect(publicTour.meetingPoint).toBeNull();
  } finally {
    const deleted = await request.delete(`/api/v1/tours/${id}`, { headers });
    expect(deleted.status()).toBe(200);
  }
});
