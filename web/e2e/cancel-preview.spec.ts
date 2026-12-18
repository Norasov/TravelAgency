import { expect, test } from '@playwright/test';
import { DEMO, loginResult } from './session';

/** Б-3: предпросмотр обеих видов брони читает серверные правила и ничего не меняет. */
test('предварительный штраф и возврат не изменяют бронь', async ({ request }) => {
  const auth = { headers: { Authorization: `Bearer ${(await loginResult(request, DEMO.manager)).token}` } };
  for (const path of ['bookings', 'guesthouse-bookings']) {
    const list = await (await request.get(`/api/v1/${path}?PageSize=100`, auth)).json();
    const booking = list.data.find((item: { status: string }) => item.status === 'Confirmed');
    expect(booking, `${path}: нужна подтверждённая бронь в отдельной демо-базе`).toBeTruthy();
    const detailUrl = `/api/v1/${path}/${booking.id}`;
    const before = await (await request.get(detailUrl, auth)).json();
    const previewResponse = await request.get(`${detailUrl}/cancel-preview`, auth);
    expect(previewResponse.status()).toBe(200);
    const preview = (await previewResponse.json()).data;
    expect(preview.status).toBe('Confirmed');
    expect(preview.number).toBe(booking.number);
    expect(preview.penaltyPercent).toBeGreaterThanOrEqual(0);
    expect(preview.penaltyPercent).toBeLessThanOrEqual(100);
    expect(preview.penaltyAmount).toBeGreaterThanOrEqual(0);
    expect(preview.refundAmount).toBeGreaterThanOrEqual(0);
    expect(preview.refundAmount).toBeLessThanOrEqual(preview.paidAmount);
    const after = await (await request.get(detailUrl, auth)).json();
    expect(after.data.status).toBe(before.data.status);
    expect(after.data.penaltyAmount).toBe(before.data.penaltyAmount);
    expect(after.data.history).toHaveLength(before.data.history.length);
    expect((await request.get(`${detailUrl}/cancel-preview`)).status()).toBe(401);
    expect((await request.get(`/api/v1/${path}/99999999-0000-0000-0000-000000000099/cancel-preview`, auth)).status()).toBe(404);
    const fresh = list.data.find((item: { status: string }) => item.status === 'New');
    expect(fresh, `${path}: нужна новая бронь в отдельной демо-базе`).toBeTruthy();
    const freshPreview = await (await request.get(`/api/v1/${path}/${fresh.id}/cancel-preview`, auth)).json();
    expect(freshPreview.data.penaltyPercent).toBe(0);
    expect(freshPreview.data.penaltyAmount).toBe(0);
    expect(freshPreview.data.refundAmount).toBe(freshPreview.data.paidAmount);
    const finished = list.data.find((item: { status: string }) => item.status === 'Completed');
    expect((await request.get(`/api/v1/${path}/${finished.id}/cancel-preview`, auth)).status()).toBe(409);
  }
});
