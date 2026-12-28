// Car: the person is where the car is.

export const CAN_LOCATE = false;

export async function locate(): Promise<{
  at: [number, number];
  accuracy: number;
} | null> {
  return null;
}
