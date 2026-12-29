/** Ends a script with a message, and marks it as failed. */
export function stop(message: string) {
  console.error(message);
  process.exitCode = 1;
}
