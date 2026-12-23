/**
 * One paint, wheel or leather to choose: a radio button that looks like a
 * lacquered sample. The light band is what tells a gloss black from the dark
 * behind it.
 */
export function PaintSample({
  group,
  id,
  name,
  price,
  hex,
  checked,
  onChoose,
}: {
  /** Shared by the samples one chooses between. */
  group: string;
  id: string;
  name: string;
  /** What it adds to the car's price, in words. */
  price: string;
  hex: string | null;
  checked: boolean;
  onChoose: (id: string) => void;
}) {
  return (
    <label
      title={name}
      className="relative block h-11 w-14 cursor-pointer lg:h-9"
    >
      <input
        type="radio"
        name={group}
        value={id}
        checked={checked}
        onChange={() => onChoose(id)}
        aria-label={`${name}, ${price}`}
        className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
      />
      <span
        aria-hidden="true"
        style={{ backgroundColor: hex ?? "#6b6e75" }}
        className="ring-offset-background peer-checked:ring-selected block h-full w-full rounded-md border border-white/25 bg-[linear-gradient(160deg,rgb(255_255_255/0.38)_0%,rgb(255_255_255/0.05)_42%,rgb(0_0_0/0.28)_100%)] peer-checked:ring-2 peer-checked:ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-white"
      />
    </label>
  );
}
