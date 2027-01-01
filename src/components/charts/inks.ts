/**
 * Line colours with a meaning. The values live in globals.css, one per theme. Any two of them
 * stay apart, also for colour-blind readers, so an entity can keep its colour on every chart.
 * Lines without a meaning of their own use the plain palette in theme.ts.
 */
export const INKS = ["blue", "orange", "teal", "yellow", "pink", "violet", "red", "neutral"] as const;
export type Ink = (typeof INKS)[number];
/** Green and red say how a price moved. Only a line that stands alone wears them. */
export type LineInk = Ink | "up" | "down";

export const inkName = (ink: LineInk) => (ink === "up" || ink === "down" ? `--${ink}` : `--ink-${ink}`);
export const inkVar = (ink: LineInk) => `var(${inkName(ink)})`;

/** Flags and habits of maps. Totals of many countries are grey: the others are measured against them. */
const PLACES: Record<string, Ink> = {
  World: "neutral", "World shares": "neutral", "Advanced economies": "neutral",
  "Emerging market & developing economies": "orange", "Emerging economies": "orange",
  "United States": "blue", "S&P 500": "blue", "AI companies, US": "blue", Americas: "blue", "Henry Hub, monthly average": "blue",
  "EU-27": "violet", "Euro area": "violet", "European Union": "violet", Europe: "violet", "Europe (geographic)": "violet",
  "STOXX Europe 600": "violet", "AI companies, Europe": "violet", "European gas (TTF), monthly average": "violet",
  China: "red", "CSI 300 fund": "red", "AI companies, China": "red", "Asia & Oceania": "red", "LNG delivered to Asia, monthly average": "red",
  Sweden: "yellow", "OMX Stockholm 30": "yellow",
  Ukraine: "teal", "AI companies": "teal", "United Kingdom": "teal", Finland: "teal", "GPR — Italy": "teal", Italy: "teal", "Middle East": "teal",
  Japan: "pink", Spain: "pink", "GPR — Spain": "pink",
  India: "orange", Africa: "orange", Netherlands: "orange", "GPR — Netherlands": "orange",
  Denmark: "red", Poland: "red", "GPR — Poland": "red",
  France: "blue", "GPR — France": "blue", Germany: "neutral", "GPR — Germany": "neutral",
};

/** Things people picture in a colour: metals, houses of fashion, warning signs. They keep it also when alone. */
const THINGS: Record<string, Ink> = {
  Gold: "yellow", Silver: "neutral", Platinum: "blue", Palladium: "violet",
  Copper: "orange", Aluminium: "blue", Nickel: "teal", Zinc: "violet", Lead: "neutral", Tin: "pink", "Iron ore": "red",
  LVMH: "blue", "Hermès": "orange", Ferrari: "red", Kering: "teal", Gucci: "teal", Richemont: "violet", "Louis Vuitton": "yellow", Chanel: "neutral", Dior: "pink",
};

/** Parts of one picture, read against each other. */
const PARTS: Record<string, Ink> = {
  Unemployment: "yellow", "Open jobs": "teal",
  "Software development postings": "blue", "All postings": "neutral",
  "Plug-in share, 12 months": "teal", "Plug-in share, single month": "neutral",
  "Global GPR": "blue", "GPR — threats": "yellow", "GPR — acts": "red",
  "Geopolitical risk": "blue", Threats: "yellow", Acts: "red",
};

/** The fixed colour of a line by its name in the data. Alone a country or a part wears the colour of the page's topic. */
export const inkOf = (label: string, alone = false): Ink | undefined => THINGS[label] ?? (alone ? undefined : PLACES[label] ?? PARTS[label]);
