import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';

/** Máximos de caracteres de las plantillas de correo de bienvenida */
export const EMAIL_TEMPLATE_LIMITS = {
  asunto: 50,
  mensaje: 500,
} as const;

const FIELD_LABELS = {
  asunto: 'Asunto',
  mensaje: 'Mensaje de bienvenida',
  urlAndroid: 'Enlace Android',
  urlIos: 'Enlace iOS',
} as const;

/** Obligatorio; solo espacios cuenta como vacío */
export function requiredText(control: AbstractControl): ValidationErrors | null {
  return String(control.value ?? '').trim() ? null : { required: true };
}

/** URL https con dominio y sin espacios */
export function httpsUrl(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (!value) return null;
  if (/^https:\/\/[^\s/]+\.[^\s/]{2,}(\/\S*)?$/i.test(value) && URL.canParse(value)) return null;
  return { url: true };
}

/** Un mensaje por cada campo que no cumple */
export function emailTemplateErrors(form: FormGroup): string[] {
  return Object.entries(FIELD_LABELS).flatMap(([field, label]) => {
    const errors = form.get(field)?.errors;
    if (!errors) return [];
    if (errors['required']) return [`${label}: es obligatorio.`];
    if (errors['maxlength']) {
      const { requiredLength, actualLength } = errors['maxlength'];
      return [`${label}: máximo ${requiredLength} caracteres (tiene ${actualLength}).`];
    }
    return [`${label}: capture una URL válida que inicie con https://`];
  });
}
