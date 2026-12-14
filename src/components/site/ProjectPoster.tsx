interface ProjectPosterProps {
  slug: string;
}

export default function ProjectPoster({ slug }: ProjectPosterProps) {
  // 목록과 상세에서 같은 표지를 유지한다.
  let seed = 0;
  for (const letter of slug) seed = (Math.imul(seed, 31) + letter.charCodeAt(0)) >>> 0;
  const tilt = 18 + seed % 48;
  const center = 160 + seed % 240;
  const glow = seed % 2 ? '#ffba81' : '#dbd7d1';

  return (
    <svg className="noon-poster absolute inset-0 size-full" viewBox="0 0 560 350" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="560" height="350" fill="#101011" />
      <g transform={`translate(${center} 175) rotate(${tilt})`} fill="none" stroke={glow}>
        {Array.from({ length: 24 }, (_, index) => (
          <ellipse key={index} rx={100 + index * 4} ry={288 - index * 9} cx={index * 6 - 90}
            strokeWidth={index === 0 ? 2 : 1} opacity={.8 - index * .03} />
        ))}
      </g>
    </svg>
  );
}
