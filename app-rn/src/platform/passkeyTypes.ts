/** The car's request to confirm an action (its 428 answer). */
export interface StepUpRequest {
  challengeId?: string;
  /** Which kind of action it is. */
  gate?: string;
  /** What will run or change, in the car's words. */
  description?: string;
  publicKey?: Record<string, unknown>;
}
export interface CanConfirm {
  (): boolean;
  /** Passkeys only work on a secure page. */
  secure: boolean;
}
/** A new passkey, in the car's text form. */
export interface NewPasskey {
  id: string;
  clientDataJSON: string;
  authenticatorData: string;
  publicKey: string;
  publicKeyAlgorithm: number;
}
