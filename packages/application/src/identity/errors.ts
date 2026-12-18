export class IdentityError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "IdentityError";
  }
}

export const AUTH_FAILED = new IdentityError(
  "AUTH_FAILED",
  401,
  "Email or password is incorrect.",
);

export function registrationRejected(): IdentityError {
  return new IdentityError("REGISTRATION_REJECTED", 409, "Registration could not be completed.");
}
