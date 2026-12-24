const S = { fill: 'none', stroke: '#0B1B33', strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
export function ThingIcon({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" {...S}>
      {id === 'car' ? (
        <>
          <path d="M6 42V32l9-3 7-13h22l8 13 6 3v10Z" fill="#FF5C1A" />
          <path d="M22 29h27l-6-9H26Z" fill="#fff" />
          <circle cx="18" cy="44" r="7" fill="#fff" />
          <circle cx="46" cy="44" r="7" fill="#fff" />
        </>
      ) : id === 'console' ? (
        <>
          <rect x="6" y="18" width="52" height="28" rx="14" fill="#C4D8F1" />
          <path d="M20 26v12M14 32h12" />
          <circle cx="42" cy="29" r="2" fill="#0B1B33" />
          <circle cx="48" cy="36" r="2" fill="#0B1B33" />
        </>
      ) : (
        <>
          <rect
            x="10"
            y="5"
            width="44"
            height="54"
            fill={{ dishwasher: '#7CA6DB', washer: '#FFFFFF', dryer: '#D94300', dehumidifier: '#B5CFEE' }[id]}
          />
          <path d="M10 18h44M17 11.500h8" />
          {id === 'dishwasher' ? (
            <path d="M19 28v20M27 28v20M35 28v20M43 28v20M17 50h30" />
          ) : id === 'dehumidifier' ? (
            <path d="M32 26c7 9 9 12 9 16a9 9 0 0 1-18 0c0-4 2-7 9-16Z" fill="#fff" />
          ) : (
            <circle cx="32" cy="38" r="13" fill={id === 'washer' ? '#7CA6DB' : '#FF5C1A'} />
          )}
        </>
      )}
    </svg>
  );
}
