import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** At least 8 characters, one upper-case letter, one lower-case letter and one digit. */
export const strongPassword: ValidatorFn = (control) => {
  const v = String(control.value ?? '');
  if (!v) return null;
  const ok = v.length >= 8 && /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v);
  return ok ? null : { strongPassword: true };
};

/**
 * Tunisian phone number: 8 digits, optional +216 prefix, spaces allowed.
 * TODO(MS1): Proprietaire.telephone has no backend constraint yet; keep both sides aligned.
 */
export const tunisianPhone: ValidatorFn = (control) => {
  const v = String(control.value ?? '').replace(/\s+/g, '');
  if (!v) return null;
  return /^(\+216)?\d{8}$/.test(v) ? null : { phone: true };
};

/** Group validator: `password` and `confirmPassword` must be equal. */
export const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { passwordsMismatch: true } : null;
};

const MESSAGES: Record<string, (e: unknown) => string> = {
  required: () => 'Ce champ est obligatoire.',
  email: () => 'Adresse e-mail invalide.',
  minlength: (e) => `Au moins ${(e as { requiredLength: number }).requiredLength} caractères.`,
  maxlength: (e) => `Au plus ${(e as { requiredLength: number }).requiredLength} caractères.`,
  strongPassword: () => '8 caractères minimum, avec une majuscule, une minuscule et un chiffre.',
  phone: () => 'Numéro tunisien attendu : 8 chiffres, +216 facultatif.',
  requiredTrue: () => 'Vous devez accepter les conditions.',
};

/** First readable error message of a control (for <mat-error>). */
export function errorMessage(control: AbstractControl | null): string {
  const errors = control?.errors;
  if (!errors) return '';
  const key = Object.keys(errors)[0];
  return MESSAGES[key]?.(errors[key]) ?? 'Valeur invalide.';
}
