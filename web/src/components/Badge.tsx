const tones: Record<string, string> = {
  available: "bg-green-100 text-green-800",
  taken: "bg-stone-200 text-stone-700",
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

export function Badge({ value }: { value: string }) {
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium capitalize ${tones[value] ?? tones.taken}`}>
      {value}
    </span>
  );
}
