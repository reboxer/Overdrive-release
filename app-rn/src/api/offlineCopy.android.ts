// Car: its service is on this device, so nothing is kept for when it can't be reached.
/** Whether what is shown was kept from before. */
export const useSavedCopy = () => false;
export const orCopy = (_path: string, ask: () => Promise<Response>) => ask();
export const fromCar = (answer: Response) => answer;
export const changeAllowed = (_path: string) => {};
