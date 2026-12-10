import { useId } from "react";
export function DoughTechnique({ kind = "window" }: { kind?: "window" | "round" | "fold" }) {
  const id = useId().replaceAll(":", "");
  return (
    <figure className="quality-technique">
      <svg
        viewBox="0 0 360 170"
        role="img"
        aria-label={
          kind === "window"
            ? "Ein kleines Teigstück vorsichtig zu einer dünnen, durchscheinenden Membran ausziehen"
            : kind === "round"
              ? "Teigoberfläche durch vorsichtiges Unterschieben und Rundwirken spannen"
              : "Teigseite sanft dehnen und zur Mitte falten"
        }
      >
        <defs>
          <radialGradient id={id}>
            <stop stopColor="#fff9df" stopOpacity=".35" />
            <stop offset=".65" stopColor="#e4d6a6" stopOpacity=".7" />
            <stop offset="1" stopColor="#b9a578" />
          </radialGradient>
        </defs>
        <ellipse cx="180" cy="146" rx="108" ry="10" fill="currentColor" opacity=".06" />
        {kind === "window" ? (
          <>
            <path
              d="M72 56 Q108 37 128 33 Q180 53 232 33 Q257 39 288 56 Q262 88 288 120 Q250 137 228 137 Q180 115 132 137 Q100 130 72 120 Q98 88 72 56Z"
              fill={`url(#${id})`}
              stroke="currentColor"
              strokeOpacity=".25"
            />
            <path
              d="M108 68 Q178 40 252 68 M108 109 Q178 136 252 109"
              fill="none"
              stroke="currentColor"
              opacity=".12"
            />
            <path
              d="M48 87H22m0 0 9-8m-9 8 9 8m281-8h26m0 0-9-8m9 8-9 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M85 123 Q91 37 180 30 Q271 38 275 123 Q180 152 85 123Z"
              fill={`url(#${id})`}
              stroke="currentColor"
              strokeOpacity=".3"
            />
            <path
              d={
                kind === "round"
                  ? "M108 113 Q180 139 252 113 M114 120L101 109l17-1 M246 120l13-11-17-1"
                  : "M102 82Q180 123 258 82 M243 71l18 11-20 7"
              }
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
      <figcaption>
        {kind === "window"
          ? "Kleines Stück entspannen lassen. Langsam dünn ausziehen – nicht mit Kraft zerreißen."
          : kind === "round"
            ? "Ränder sanft nach unten führen. Mit kurzen Bewegungen auf der Arbeitsfläche spannen; Oberfläche nicht aufreißen."
            : "Eine Seite vorsichtig dehnen, zur Mitte legen. Rundum wiederholen, ohne den Teig zu zerreißen."}
      </figcaption>
    </figure>
  );
}
