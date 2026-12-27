/** The ten companies of the STOXX Europe Luxury 10. Update the list when the index changes its members. */
export interface LuxuryShare {
  symbol: string;
  name: string;
  currency: "EUR" | "CHF" | "GBp";
  /** Yahoo symbol of the rate that turns the price into euros. */
  rate?: string;
}

export const LUXURY_SHARES: LuxuryShare[] = [
  { symbol: "MC.PA", name: "LVMH", currency: "EUR" },
  { symbol: "RMS.PA", name: "Hermès", currency: "EUR" },
  { symbol: "RACE.MI", name: "Ferrari", currency: "EUR" },
  { symbol: "CFR.SW", name: "Richemont", currency: "CHF", rate: "EURCHF=X" },
  { symbol: "KER.PA", name: "Kering", currency: "EUR" },
  { symbol: "EL.PA", name: "EssilorLuxottica", currency: "EUR" },
  { symbol: "MONC.MI", name: "Moncler", currency: "EUR" },
  { symbol: "BRBY.L", name: "Burberry", currency: "GBp", rate: "EURGBP=X" },
  { symbol: "BC.MI", name: "Brunello Cucinelli", currency: "EUR" },
  { symbol: "CDI.PA", name: "Christian Dior", currency: "EUR" },
];

/** Lines in the company comparison. The bars below it show all ten. */
export const CHARTED = 5;
