const colors = {
  gray: "bg-gray-100 text-gray-700",
  amber: "bg-amber-100 text-amber-800",
  green: "bg-green-100 text-green-800",
  red: "bg-red-100 text-red-800",
};

export type LabelColor = keyof typeof colors;

type ColorLabelProps = { color: LabelColor; children: React.ReactNode };

/** A word or two on a colored background, such as a status. */
export function ColorLabel({ color, children }: ColorLabelProps) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${colors[color]}`}
    >
      {children}
    </span>
  );
}
