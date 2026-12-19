import test from 'node:test';
import assert from 'node:assert/strict';
import { isSignaturePosition, signaturePositionOccupant, signaturePositionTakenMessage } from '../lib/signature-order.ts';
import { buildDishFormData, buildRestaurantFormData } from '../lib/form-data.ts';

const dishes = [
  { _id: 'a', name: 'Mutton Rezala', isSignatureDish: true, signatureOrder: 1 },
  { _id: 'b', name: 'Morog Polao', isSignatureDish: true, signatureOrder: 2 },
  { _id: 'c', name: 'Salad', isSignatureDish: false, signatureOrder: null },
];

test('only positions 1 to 3 are accepted', () => {
  assert.deepEqual([0, 1, 2, 3, 4, null, undefined, '1'].map(isSignaturePosition), [false, true, true, true, false, false, false, false]);
});

test('a position held by another signature dish is reported with that dish', () => {
  assert.equal(signaturePositionOccupant(dishes, 2, 'a')?.name, 'Morog Polao');
  assert.equal(signaturePositionOccupant(dishes, 3, 'a'), undefined);
  assert.equal(signaturePositionOccupant(dishes, 1, 'a'), undefined, 'a dish keeps its own position');
  assert.equal(signaturePositionOccupant(dishes, 1)?.name, 'Mutton Rezala', 'a new dish has no id');
  assert.match(signaturePositionTakenMessage(2, 'Morog Polao'), /Position 2 .*Morog Polao/);
});

test('registration drafts are matched by clientId', () => {
  const drafts = [{ clientId: 'x', name: 'Soup', signatureOrder: 1 }, { clientId: 'y', name: 'Pasta', signatureOrder: 1 }];
  assert.equal(signaturePositionOccupant(drafts, 1, 'y')?.name, 'Soup');
});

test('the position is sent only for signature dishes', () => {
  const signature = buildDishFormData({ name: 'Cake', price: 8, isSignatureDish: true, signatureOrder: 2 });
  assert.equal(signature.get('signatureOrder'), '2');
  const regular = buildDishFormData({ name: 'Cake', price: 8, isSignatureDish: false, signatureOrder: 2 });
  assert.equal(regular.has('signatureOrder'), false);
  const photo = new File(['image'], 'soup.png', { type: 'image/png' });
  const registration = buildRestaurantFormData({ title: 'R', description: 'D', location: { address: 'S', city: 'B', country: 'G', latitude: 1, longitude: 1 }, imageFiles: [], signatureDishes: [{ clientId: 'x', name: 'Soup', description: 'Soup', price: 8, imageFiles: [photo], signatureOrder: 3 }] });
  assert.equal(JSON.parse(registration.get('signatureDishes'))[0].signatureOrder, 3);
});

test('swapping needs an existing, different position and is sent only when asked', async () => {
  const { canSwapSignaturePosition } = await import('../lib/signature-order.ts');
  assert.equal(canSwapSignaturePosition(1, 3), true);
  assert.equal(canSwapSignaturePosition(3, 3), false);
  assert.equal(canSwapSignaturePosition(null, 3), false, 'a new dish has no position to give away');
  assert.equal(buildDishFormData({ name: 'Cake', price: 8, isSignatureDish: true, signatureOrder: 3, swapSignatureOrder: true }).get('swapSignatureOrder'), 'true');
  assert.equal(buildDishFormData({ name: 'Cake', price: 8, isSignatureDish: true, signatureOrder: 3 }).has('swapSignatureOrder'), false);
});
