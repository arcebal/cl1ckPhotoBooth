export function CameraIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4.75 7.75h2.1l1.2-2h7.9l1.2 2h2.1c.97 0 1.75.78 1.75 1.75v8c0 .97-.78 1.75-1.75 1.75H4.75A1.75 1.75 0 0 1 3 17.5v-8c0-.97.78-1.75 1.75-1.75Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="13" r="3.25" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function UploadIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4.25c0 .97.78 1.75 1.75 1.75h10.5c.97 0 1.75-.78 1.75-1.75V14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function PeopleIcon({ count }: { count: number }) {
  const positions = count === 1 ? [12] : count === 2 ? [8.5, 15.5] : [6, 12, 18];
  return (
    <svg className="h-7 w-9" viewBox="0 0 24 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      {positions.map((x, index) => (
        <g key={x} opacity={count === 3 && index !== 1 ? 0.84 : 1}>
          <circle cx={x} cy="6" r="2.35" fill="currentColor" />
          <path
            d={`M${x - 3.5} 16c.15-3 1.3-5 3.5-5s3.35 2 3.5 5`}
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </g>
      ))}
    </svg>
  );
}

export function Snowflake({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M12 2l-2 2m2-2 2 2m-2 18-2-2m2 2 2-2M3.34 7l2.73.73M3.34 7l.63-2.76m16.69 12.77-2.73-.73m2.73.73-.63 2.76M3.34 17l.63 2.76M3.34 17l2.73-.73M20.66 7l-.63-2.76M20.66 7l-2.73.73"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}
