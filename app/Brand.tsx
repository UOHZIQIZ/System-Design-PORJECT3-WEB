import { clientPath } from "./session";
export default function Brand({ tagline }: { tagline: string }) {
  return (
    <a className="brand" href={clientPath("/")}>
      <svg width="31" height="31" viewBox="0 0 32 32" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + i * 36 + " 16 16)"}
            d="M16 1V14"
            stroke="currentColor"
            strokeWidth="3.6"
          />
        ))}
      </svg>
      <span>
        Research<small>{tagline}</small>
      </span>
    </a>
  );
}
