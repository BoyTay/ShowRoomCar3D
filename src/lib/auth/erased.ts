/** The address erase_account() leaves on an account whose orders are kept. */
export const ERASED_EMAIL = "erased-%@showroom.invalid";

export const isErased = (email: string | undefined): boolean =>
  !!email?.startsWith("erased-") && email.endsWith("@showroom.invalid");
