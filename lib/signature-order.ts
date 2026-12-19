// Rules for the display position of signature dishes. The backend enforces the
// same rules; these give the user the message before the request is sent.

export const signaturePositions = [1, 2, 3] as const;

type PositionedDish = { _id?: string; clientId?: string; name: string; isSignatureDish?: boolean; signatureOrder?: number | null };

export const isSignaturePosition = (value: unknown): value is number =>
  typeof value === 'number' && (signaturePositions as readonly number[]).includes(value);

/** The other signature dish that already holds `position`, if any. */
export const signaturePositionOccupant = <T extends PositionedDish>(
  dishes: T[],
  position: number,
  selfId?: string,
): T | undefined =>
  dishes.find(
    (dish) =>
      dish.isSignatureDish !== false &&
      dish.signatureOrder === position &&
      (selfId === undefined || (dish._id ?? dish.clientId) !== selfId),
  );

/** Swapping needs the edited dish to already hold a different position. */
export const canSwapSignaturePosition = (
  current: number | null | undefined,
  wanted: number | null | undefined,
): boolean => isSignaturePosition(current) && isSignaturePosition(wanted) && current !== wanted;

export const signaturePositionRequiredMessage = 'Bitte eine Position (1 bis 3) für das Signature-Gericht angeben.';

export const signaturePositionTakenMessage = (position: number, name: string) =>
  `Position ${position} ist bereits durch „${name}“ belegt. Bitte zuerst die Position von „${name}“ ändern.`;
