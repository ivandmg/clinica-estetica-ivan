import "server-only";

/**
 * Efectos posteriores a crear/cancelar/reprogramar una cita: correos y
 * Google Calendar. Se ejecutan después de responder al cliente (next/server `after`).
 * Implementación completa en src/lib/notifications/* (Fase 4).
 */
export { onBookingCreated, onBookingCancelled, onBookingRescheduled } from "@/lib/notifications";
