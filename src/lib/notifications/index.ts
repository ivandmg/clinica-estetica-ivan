import "server-only";

// Se completa en la Fase 4 (correos + Google Calendar).
export async function onBookingCreated(bookingId: string) {
  console.info("[reservas] creada", bookingId);
}
export async function onBookingCancelled(bookingId: string, by: "customer" | "manager") {
  console.info("[reservas] cancelada", bookingId, by);
}
export async function onBookingRescheduled(bookingId: string, previousStart: string) {
  console.info("[reservas] reprogramada", bookingId, previousStart);
}
