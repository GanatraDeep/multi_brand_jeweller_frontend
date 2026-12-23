/** Used by the deploy script's health check. */
export function GET() {
  return Response.json({ status: 'ok' });
}
