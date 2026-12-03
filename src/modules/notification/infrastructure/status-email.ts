const LABELS: Record<string, string> = {
  in_review: 'en revisión',
  accepted: 'aceptada',
  rejected: 'rechazada',
};

/** Same subject and body whatever the transport (SMTP, Brevo or Resend). */
export function renderStatusEmail(status: string): { subject: string; text: string } {
  const label = LABELS[status] ?? status;
  return {
    subject: 'Tu postulación cambió de estado en OportuNext',
    text: `Tu postulación ahora está ${label}. Ingresa a OportuNext para ver los detalles.`,
  };
}
