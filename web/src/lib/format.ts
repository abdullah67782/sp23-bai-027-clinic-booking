const zone = "Asia/Karachi";
const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: zone });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });

export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatRange = (start: string, end: string) =>
  `${time.format(new Date(start))} to ${time.format(new Date(end))}`;
