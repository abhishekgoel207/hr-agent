/** Tells Render the app is running. Anyone can open this, so it says nothing else. */
export function GET() {
  return new Response("OK");
}
