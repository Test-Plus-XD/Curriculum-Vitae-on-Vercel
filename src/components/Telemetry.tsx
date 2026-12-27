'use client';

import { useEffect, useState } from 'react';

// Hong Kong's time of day, as HH:MM:SS.
function hongKongTime(date: Date) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

// Mission-control readout: Hong Kong's time, live, and its coordinates. Wide screens only, and painted rather than written:
// it says nothing about the owner, so readers of the page's text never meet it.
export default function Telemetry() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const update = () => setTime(hongKongTime(new Date()));
    update();
    const id = window.setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="telemetry" aria-hidden="true" data-header-item="">
      <span className="telemetry-dot" />
      <span data-glyphs={`HKT ${time ?? '--:--:--'}`} />
      <span className="telemetry-sep" data-glyphs="/" />
      <span data-glyphs="22.31°N 114.22°E" />
    </span>
  );
}
