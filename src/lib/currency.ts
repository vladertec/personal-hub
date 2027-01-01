/** London quotes shares in pence and market values in pounds. */
export const capCurrency = (priceCurrency: string) => (priceCurrency === "GBp" ? "GBP" : priceCurrency);
