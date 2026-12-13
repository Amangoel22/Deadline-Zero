export function Mark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      aria-hidden="true"
      fill="none"
      className="accent"
    >
      <circle
        cx="18"
        cy="18"
        r="14"
        stroke="currentColor"
        strokeWidth="4"
        strokeDasharray="70 18"
        transform="rotate(-8 18 18)"
      />
      <path d="M9 27 28 4l-5 15-14 8Z" fill="currentColor" />
    </svg>
  );
}
export function Orbit() {
  return (
    <svg className="orbit" viewBox="0 0 400 300" fill="none" aria-hidden="true">
      {Array.from({ length: 46 }, (_, i) => (
        <ellipse
          key={i}
          cx={213 + i * 0.9}
          cy={145 + i * 0.3}
          rx={76 + i * 1.65}
          ry={130 - i * 1.75}
          transform={"rotate(" + (i * 2.4 - 55) + " 220 155)"}
          stroke="currentColor"
          opacity={0.35 + i * 0.012}
          strokeWidth=".95"
        />
      ))}
    </svg>
  );
}
