/** A short message shown where a page's content would be. */
export function EmptyMessage({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-gray-300 px-4 py-12 text-center text-gray-600">
      {children}
    </p>
  );
}
