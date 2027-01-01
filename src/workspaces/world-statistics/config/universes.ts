import type { Company, RegionId } from "@/lib/types";

/*
 * Every symbol below was checked against the market-data provider (exchange, currency, name).
 * Each company appears once, in the bucket of its domicile, using one listing only
 * (no ADR + local double counting). "row" = rest of world, used only in Worldwide.
 */

const HK = "Hong Kong listing (HKEX), mainland-China company";
const HK_SECONDARY = "Hong Kong listing; also has a US ADR (not counted)";

export const AI_COMPANIES: Company[] = [
  // USA
  { symbol: "NVDA", name: "NVIDIA", bucket: "us", country: "US", group: "semis", exposure: "focused" },
  { symbol: "AMD", name: "AMD", bucket: "us", country: "US", group: "semis", exposure: "focused" },
  { symbol: "AVGO", name: "Broadcom", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "INTC", name: "Intel", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "QCOM", name: "Qualcomm", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "MRVL", name: "Marvell", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "MU", name: "Micron", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "AMAT", name: "Applied Materials", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "LRCX", name: "Lam Research", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "KLAC", name: "KLA", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "SNPS", name: "Synopsys", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "CDNS", name: "Cadence", bucket: "us", country: "US", group: "semis", exposure: "supplier" },
  { symbol: "AAPL", name: "Apple", bucket: "us", country: "US", group: "models", exposure: "diversified" },
  { symbol: "MSFT", name: "Microsoft", bucket: "us", country: "US", group: "models", exposure: "diversified" },
  { symbol: "GOOGL", name: "Alphabet", bucket: "us", country: "US", group: "models", exposure: "diversified" },
  { symbol: "META", name: "Meta Platforms", bucket: "us", country: "US", group: "models", exposure: "diversified" },
  { symbol: "AMZN", name: "Amazon", bucket: "us", country: "US", group: "cloud", exposure: "diversified" },
  { symbol: "ORCL", name: "Oracle", bucket: "us", country: "US", group: "cloud", exposure: "diversified" },
  { symbol: "CRWV", name: "CoreWeave", bucket: "us", country: "US", group: "cloud", exposure: "focused" },
  { symbol: "EQIX", name: "Equinix", bucket: "us", country: "US", group: "cloud", exposure: "supplier" },
  { symbol: "DLR", name: "Digital Realty", bucket: "us", country: "US", group: "cloud", exposure: "supplier" },
  { symbol: "PLTR", name: "Palantir", bucket: "us", country: "US", group: "software", exposure: "focused" },
  { symbol: "CRM", name: "Salesforce", bucket: "us", country: "US", group: "software", exposure: "diversified" },
  { symbol: "NOW", name: "ServiceNow", bucket: "us", country: "US", group: "software", exposure: "diversified" },
  { symbol: "SNOW", name: "Snowflake", bucket: "us", country: "US", group: "software", exposure: "diversified" },
  { symbol: "PATH", name: "UiPath", bucket: "us", country: "US", group: "software", exposure: "focused" },
  { symbol: "ISRG", name: "Intuitive Surgical", bucket: "us", country: "US", group: "robotics", exposure: "diversified" },
  { symbol: "ROK", name: "Rockwell Automation", bucket: "us", country: "US", group: "robotics", exposure: "supplier" },
  { symbol: "SYM", name: "Symbotic", bucket: "us", country: "US", group: "robotics", exposure: "focused" },
  { symbol: "ANET", name: "Arista Networks", bucket: "us", country: "US", group: "networking", exposure: "supplier" },
  { symbol: "CSCO", name: "Cisco", bucket: "us", country: "US", group: "networking", exposure: "supplier" },
  { symbol: "SMCI", name: "Super Micro Computer", bucket: "us", country: "US", group: "networking", exposure: "supplier" },
  { symbol: "DELL", name: "Dell Technologies", bucket: "us", country: "US", group: "networking", exposure: "diversified" },
  { symbol: "VRT", name: "Vertiv", bucket: "us", country: "US", group: "power", exposure: "supplier" },
  { symbol: "VST", name: "Vistra", bucket: "us", country: "US", group: "power", exposure: "supplier" },
  { symbol: "CEG", name: "Constellation Energy", bucket: "us", country: "US", group: "power", exposure: "supplier" },
  { symbol: "GEV", name: "GE Vernova", bucket: "us", country: "US", group: "power", exposure: "supplier" },

  // China (mainland A-shares and Hong Kong listings of mainland companies)
  { symbol: "9988.HK", name: "Alibaba", bucket: "cn", country: "CN", group: "models", exposure: "diversified", listingNote: HK_SECONDARY },
  { symbol: "0700.HK", name: "Tencent", bucket: "cn", country: "CN", group: "models", exposure: "diversified", listingNote: HK },
  { symbol: "9888.HK", name: "Baidu", bucket: "cn", country: "CN", group: "models", exposure: "diversified", listingNote: HK_SECONDARY },
  { symbol: "2513.HK", name: "Zhipu (Z.ai)", bucket: "cn", country: "CN", group: "models", exposure: "focused", listingNote: HK },
  { symbol: "0100.HK", name: "MiniMax", bucket: "cn", country: "CN", group: "models", exposure: "focused", listingNote: HK },
  { symbol: "0020.HK", name: "SenseTime", bucket: "cn", country: "CN", group: "software", exposure: "focused", listingNote: HK },
  { symbol: "002230.SZ", name: "iFLYTEK", bucket: "cn", country: "CN", group: "software", exposure: "focused" },
  { symbol: "688111.SS", name: "Kingsoft Office", bucket: "cn", country: "CN", group: "software", exposure: "diversified" },
  { symbol: "688981.SS", name: "SMIC", bucket: "cn", country: "CN", group: "semis", exposure: "supplier", listingNote: "Shanghai STAR A-share; HK line 0981.HK not counted" },
  { symbol: "688256.SS", name: "Cambricon", bucket: "cn", country: "CN", group: "semis", exposure: "focused" },
  { symbol: "688041.SS", name: "Hygon Information", bucket: "cn", country: "CN", group: "semis", exposure: "supplier" },
  { symbol: "002371.SZ", name: "NAURA Technology", bucket: "cn", country: "CN", group: "semis", exposure: "supplier" },
  { symbol: "3896.HK", name: "Kingsoft Cloud", bucket: "cn", country: "CN", group: "cloud", exposure: "diversified", listingNote: HK },
  { symbol: "300308.SZ", name: "Zhongji Innolight", bucket: "cn", country: "CN", group: "networking", exposure: "supplier" },
  { symbol: "300502.SZ", name: "Eoptolink", bucket: "cn", country: "CN", group: "networking", exposure: "supplier" },
  { symbol: "000977.SZ", name: "Inspur Electronic", bucket: "cn", country: "CN", group: "networking", exposure: "supplier" },
  { symbol: "601138.SS", name: "Foxconn Industrial Internet", bucket: "cn", country: "CN", group: "networking", exposure: "supplier" },
  { symbol: "9880.HK", name: "UBTech Robotics", bucket: "cn", country: "CN", group: "robotics", exposure: "focused", listingNote: HK },
  { symbol: "300124.SZ", name: "Inovance", bucket: "cn", country: "CN", group: "robotics", exposure: "supplier" },
  { symbol: "9660.HK", name: "Horizon Robotics", bucket: "cn", country: "CN", group: "semis", exposure: "focused", listingNote: HK },
  { symbol: "2533.HK", name: "Black Sesame", bucket: "cn", country: "CN", group: "semis", exposure: "focused", listingNote: HK },
  { symbol: "002415.SZ", name: "Hikvision", bucket: "cn", country: "CN", group: "software", exposure: "focused" },
  { symbol: "688012.SS", name: "AMEC", bucket: "cn", country: "CN", group: "semis", exposure: "supplier" },
  { symbol: "603501.SS", name: "OmniVision", bucket: "cn", country: "CN", group: "semis", exposure: "supplier" },
  { symbol: "688008.SS", name: "Montage Technology", bucket: "cn", country: "CN", group: "semis", exposure: "supplier" },

  // EU-27 (domiciled in an EU member state)
  { symbol: "ASML.AS", name: "ASML", bucket: "eu", country: "NL", group: "semis", exposure: "supplier" },
  { symbol: "ASM.AS", name: "ASM International", bucket: "eu", country: "NL", group: "semis", exposure: "supplier" },
  { symbol: "BESI.AS", name: "BE Semiconductor", bucket: "eu", country: "NL", group: "semis", exposure: "supplier" },
  { symbol: "IFX.DE", name: "Infineon", bucket: "eu", country: "DE", group: "semis", exposure: "supplier" },
  { symbol: "STMPA.PA", name: "STMicroelectronics", bucket: "eu", country: "NL", group: "semis", exposure: "supplier", listingNote: "Euronext Paris line; Milan/NYSE lines not counted" },
  { symbol: "SAP.DE", name: "SAP", bucket: "eu", country: "DE", group: "software", exposure: "diversified" },
  { symbol: "CAP.PA", name: "Capgemini", bucket: "eu", country: "FR", group: "software", exposure: "diversified" },
  { symbol: "OVH.PA", name: "OVHcloud", bucket: "eu", country: "FR", group: "cloud", exposure: "diversified" },
  { symbol: "SIE.DE", name: "Siemens", bucket: "eu", country: "DE", group: "robotics", exposure: "diversified" },
  { symbol: "NOKIA.HE", name: "Nokia", bucket: "eu", country: "FI", group: "networking", exposure: "supplier" },
  { symbol: "ERIC-B.ST", name: "Ericsson", bucket: "eu", country: "SE", group: "networking", exposure: "supplier" },
  { symbol: "SU.PA", name: "Schneider Electric", bucket: "eu", country: "FR", group: "power", exposure: "supplier" },
  { symbol: "LR.PA", name: "Legrand", bucket: "eu", country: "FR", group: "power", exposure: "supplier" },
  { symbol: "PRY.MI", name: "Prysmian", bucket: "eu", country: "IT", group: "power", exposure: "supplier" },
  { symbol: "ENR.DE", name: "Siemens Energy", bucket: "eu", country: "DE", group: "power", exposure: "supplier" },
  { symbol: "ETN", name: "Eaton", bucket: "eu", country: "IE", group: "power", exposure: "supplier", listingNote: "Irish domicile, NYSE listing" },
  { symbol: "NXPI", name: "NXP", bucket: "eu", country: "NL", group: "semis", exposure: "supplier", listingNote: "Dutch company, Nasdaq listing" },
  { symbol: "SOI.PA", name: "Soitec", bucket: "eu", country: "FR", group: "semis", exposure: "supplier" },
  { symbol: "AIXA.DE", name: "Aixtron", bucket: "eu", country: "DE", group: "semis", exposure: "supplier" },
  { symbol: "SMHN.DE", name: "SUSS MicroTec", bucket: "eu", country: "DE", group: "semis", exposure: "supplier" },
  { symbol: "DSY.PA", name: "Dassault Systèmes", bucket: "eu", country: "FR", group: "software", exposure: "diversified" },
  // No Swedish foundation-model lab is listed. These are the public names with a real product in the groups above.
  { symbol: "HEXA-B.ST", name: "Hexagon", bucket: "eu", country: "SE", group: "software", exposure: "diversified" },
  { symbol: "TOBII.ST", name: "Tobii", bucket: "eu", country: "SE", group: "software", exposure: "focused" },
  { symbol: "SECT-B.ST", name: "Sectra", bucket: "eu", country: "SE", group: "software", exposure: "diversified" },
  { symbol: "RAY-B.ST", name: "RaySearch", bucket: "eu", country: "SE", group: "software", exposure: "focused" },
  { symbol: "CEVI.ST", name: "CellaVision", bucket: "eu", country: "SE", group: "software", exposure: "focused" },
  { symbol: "MYCR.ST", name: "Mycronic", bucket: "eu", country: "SE", group: "semis", exposure: "supplier" },
  { symbol: "SIVE.ST", name: "Sivers Semiconductors", bucket: "eu", country: "SE", group: "semis", exposure: "supplier" },
  { symbol: "HMS.ST", name: "HMS Networks", bucket: "eu", country: "SE", group: "networking", exposure: "supplier" },
  // Ukraine: no priced listing is an AI business. The agriculture names stay in MARKET_COMPANIES.

  // Rest of world (Worldwide view only)
  { symbol: "2330.TW", name: "TSMC", bucket: "row", country: "TW", group: "semis", exposure: "supplier" },
  { symbol: "005930.KS", name: "Samsung Electronics", bucket: "row", country: "KR", group: "semis", exposure: "diversified" },
  { symbol: "000660.KS", name: "SK hynix", bucket: "row", country: "KR", group: "semis", exposure: "supplier" },
  { symbol: "8035.T", name: "Tokyo Electron", bucket: "row", country: "JP", group: "semis", exposure: "supplier" },
  { symbol: "6857.T", name: "Advantest", bucket: "row", country: "JP", group: "semis", exposure: "supplier" },
  { symbol: "ARM", name: "Arm Holdings", bucket: "row", country: "GB", group: "semis", exposure: "supplier", listingNote: "UK company, Nasdaq listing" },
  { symbol: "9984.T", name: "SoftBank Group", bucket: "row", country: "JP", group: "models", exposure: "diversified" },
  { symbol: "6861.T", name: "Keyence", bucket: "row", country: "JP", group: "robotics", exposure: "supplier" },
  { symbol: "6954.T", name: "Fanuc", bucket: "row", country: "JP", group: "robotics", exposure: "focused" },
  { symbol: "6506.T", name: "Yaskawa", bucket: "row", country: "JP", group: "robotics", exposure: "focused" },
  { symbol: "ABBN.SW", name: "ABB", bucket: "row", country: "CH", group: "robotics", exposure: "diversified" },
  { symbol: "6723.T", name: "Renesas", bucket: "row", country: "JP", group: "semis", exposure: "supplier" },
  { symbol: "6920.T", name: "Lasertec", bucket: "row", country: "JP", group: "semis", exposure: "supplier" },
  { symbol: "6146.T", name: "DISCO", bucket: "row", country: "JP", group: "semis", exposure: "supplier" },
  { symbol: "042700.KS", name: "Hanmi Semiconductor", bucket: "row", country: "KR", group: "semis", exposure: "supplier" },
  { symbol: "035420.KS", name: "NAVER", bucket: "row", country: "KR", group: "models", exposure: "diversified" },
];

export const MARKET_COMPANIES: Company[] = [
  // USA
  ...(
    [
      ["AAPL", "Apple", "technology"], ["MSFT", "Microsoft", "technology"], ["NVDA", "NVIDIA", "technology"], ["AVGO", "Broadcom", "technology"], ["ORCL", "Oracle", "technology"],
      ["GOOGL", "Alphabet", "communications"], ["META", "Meta Platforms", "communications"], ["NFLX", "Netflix", "communications"], ["DIS", "Walt Disney", "communications"], ["T", "AT&T", "communications"], ["VZ", "Verizon", "communications"],
      ["AMZN", "Amazon", "consumer"], ["TSLA", "Tesla", "consumer"], ["WMT", "Walmart", "consumer"], ["COST", "Costco", "consumer"], ["HD", "Home Depot", "consumer"], ["MCD", "McDonald's", "consumer"], ["PG", "Procter & Gamble", "consumer"], ["KO", "Coca-Cola", "consumer"], ["PEP", "PepsiCo", "consumer"],
      ["BRK-B", "Berkshire Hathaway", "financials"], ["JPM", "JPMorgan Chase", "financials"], ["V", "Visa", "financials"], ["MA", "Mastercard", "financials"], ["BAC", "Bank of America", "financials"], ["GS", "Goldman Sachs", "financials"],
      ["XOM", "ExxonMobil", "energy"], ["CVX", "Chevron", "energy"], ["COP", "ConocoPhillips", "energy"],
      ["LLY", "Eli Lilly", "healthcare"], ["UNH", "UnitedHealth", "healthcare"], ["JNJ", "Johnson & Johnson", "healthcare"], ["ABBV", "AbbVie", "healthcare"], ["MRK", "Merck & Co.", "healthcare"],
      ["CAT", "Caterpillar", "industrials"], ["GE", "GE Aerospace", "industrials"], ["HON", "Honeywell", "industrials"], ["UNP", "Union Pacific", "industrials"], ["RTX", "RTX", "industrials"],
      ["SHW", "Sherwin-Williams", "materials"], ["FCX", "Freeport-McMoRan", "materials"],
      ["NEE", "NextEra Energy", "utilities"], ["DUK", "Duke Energy", "utilities"], ["SO", "Southern Co.", "utilities"],
      ["PLD", "Prologis", "realestate"], ["AMT", "American Tower", "realestate"],
    ] as const
  ).map(([symbol, name, group]): Company => ({ symbol, name, group, bucket: "us", country: "US" })),

  // China
  ...(
    [
      ["0700.HK", "Tencent", "communications", HK], ["9988.HK", "Alibaba", "consumer", HK_SECONDARY], ["3690.HK", "Meituan", "consumer", HK], ["1810.HK", "Xiaomi", "technology", HK], ["9999.HK", "NetEase", "communications", HK_SECONDARY], ["9618.HK", "JD.com", "consumer", HK_SECONDARY], ["9633.HK", "Nongfu Spring", "consumer", HK], ["9961.HK", "Trip.com", "consumer", HK_SECONDARY], ["2020.HK", "ANTA Sports", "consumer", HK], ["PDD", "PDD Holdings", "consumer", "Chinese company, Nasdaq listing"],
      ["600519.SS", "Kweichow Moutai", "consumer"], ["000858.SZ", "Wuliangye Yibin", "consumer"], ["000333.SZ", "Midea Group", "consumer"], ["002594.SZ", "BYD", "consumer"],
      ["300750.SZ", "CATL", "industrials"], ["600031.SS", "Sany Heavy Industry", "industrials"], ["601766.SS", "CRRC", "industrials"],
      ["601398.SS", "ICBC", "financials"], ["601939.SS", "China Construction Bank", "financials"], ["601318.SS", "Ping An Insurance", "financials"], ["600036.SS", "China Merchants Bank", "financials"], ["600030.SS", "CITIC Securities", "financials"],
      ["601857.SS", "PetroChina", "energy"], ["600028.SS", "Sinopec", "energy"], ["601088.SS", "China Shenhua Energy", "energy"],
      ["600276.SS", "Jiangsu Hengrui Pharma", "healthcare"], ["300760.SZ", "Mindray", "healthcare"], ["603259.SS", "WuXi AppTec", "healthcare"],
      ["601899.SS", "Zijin Mining", "materials"], ["600309.SS", "Wanhua Chemical", "materials"],
      ["600900.SS", "China Yangtze Power", "utilities"],
      ["600941.SS", "China Mobile (A-share)", "communications"], ["601728.SS", "China Telecom (A-share)", "communications"],
      ["688981.SS", "SMIC", "technology"],
      ["600048.SS", "Poly Developments", "realestate"],
    ] as const
  ).map(([symbol, name, group, listingNote]): Company => ({ symbol, name, group, bucket: "cn", country: "CN", listingNote })),

  // EU-27
  ...(
    [
      ["ASML.AS", "ASML", "technology", "NL"], ["SAP.DE", "SAP", "technology", "DE"], ["IFX.DE", "Infineon", "technology", "DE"], ["PRX.AS", "Prosus", "technology", "NL"], ["ACN", "Accenture", "technology", "IE"],
      ["DTE.DE", "Deutsche Telekom", "communications", "DE"], ["SPOT", "Spotify", "communications", "LU"],
      ["MC.PA", "LVMH", "consumer", "FR"], ["RMS.PA", "Hermès", "consumer", "FR"], ["OR.PA", "L'Oréal", "consumer", "FR"], ["ITX.MC", "Inditex", "consumer", "ES"], ["ABI.BR", "AB InBev", "consumer", "BE"], ["MBG.DE", "Mercedes-Benz", "consumer", "DE"], ["VOW3.DE", "Volkswagen (pref.)", "consumer", "DE"], ["BMW.DE", "BMW", "consumer", "DE"], ["P911.DE", "Porsche AG", "consumer", "DE"], ["HEN3.DE", "Henkel", "consumer", "DE"],
      ["ALV.DE", "Allianz", "financials", "DE"], ["MUV2.DE", "Munich Re", "financials", "DE"], ["BNP.PA", "BNP Paribas", "financials", "FR"], ["SAN.MC", "Banco Santander", "financials", "ES"], ["ISP.MI", "Intesa Sanpaolo", "financials", "IT"], ["UCG.MI", "UniCredit", "financials", "IT"], ["INGA.AS", "ING", "financials", "NL"], ["BBVA.MC", "BBVA", "financials", "ES"], ["CABK.MC", "CaixaBank", "financials", "ES"], ["DB1.DE", "Deutsche Börse", "financials", "DE"], ["DBK.DE", "Deutsche Bank", "financials", "DE"], ["EBS.VI", "Erste Group", "financials", "AT"], ["CBK.DE", "Commerzbank", "financials", "DE"], ["HNR1.DE", "Hannover Re", "financials", "DE"],
      ["TTE.PA", "TotalEnergies", "energy", "FR"], ["ENI.MI", "Eni", "energy", "IT"], ["PKN.WA", "Orlen", "energy", "PL"], ["REP.MC", "Repsol", "energy", "ES"],
      ["NOVO-B.CO", "Novo Nordisk", "healthcare", "DK"], ["SAN.PA", "Sanofi", "healthcare", "FR"], ["ARGX.BR", "argenx", "healthcare", "NL"], ["MDT", "Medtronic", "healthcare", "IE"], ["MRK.DE", "Merck KGaA", "healthcare", "DE"], ["BAYN.DE", "Bayer", "healthcare", "DE"], ["SHL.DE", "Siemens Healthineers", "healthcare", "DE"],
      ["SIE.DE", "Siemens", "industrials", "DE"], ["SU.PA", "Schneider Electric", "industrials", "FR"], ["AIR.PA", "Airbus", "industrials", "NL"], ["SAF.PA", "Safran", "industrials", "FR"], ["RHM.DE", "Rheinmetall", "industrials", "DE"], ["DSV.CO", "DSV", "industrials", "DK"], ["ATCO-A.ST", "Atlas Copco", "industrials", "SE"], ["VOLV-B.ST", "Volvo", "industrials", "SE"],
      ["ENR.DE", "Siemens Energy", "industrials", "DE"], ["ETN", "Eaton", "industrials", "IE"], ["TT", "Trane Technologies", "industrials", "IE"], ["JCI", "Johnson Controls", "industrials", "IE"], ["DHL.DE", "DHL", "industrials", "DE"], ["AENA.MC", "Aena", "industrials", "ES"], ["FER.MC", "Ferrovial", "industrials", "NL"],
      ["ERIC-B.ST", "Ericsson", "technology", "SE"], ["HEXA-B.ST", "Hexagon", "technology", "SE"],
      ["HM-B.ST", "H&M", "consumer", "SE"], ["ESSITY-B.ST", "Essity", "consumer", "SE"],
      ["INVE-B.ST", "Investor AB", "financials", "SE"], ["SEB-A.ST", "SEB", "financials", "SE"], ["SHB-A.ST", "Handelsbanken", "financials", "SE"],
      ["SAND.ST", "Sandvik", "industrials", "SE"], ["ASSA-B.ST", "Assa Abloy", "industrials", "SE"],
      ["AI.PA", "Air Liquide", "materials", "FR"], ["BAS.DE", "BASF", "materials", "DE"], ["HEI.DE", "Heidelberg Materials", "materials", "DE"],
      ["IBE.MC", "Iberdrola", "utilities", "ES"], ["ENEL.MI", "Enel", "utilities", "IT"], ["ELE.MC", "Endesa", "utilities", "ES"], ["EOAN.DE", "E.ON", "utilities", "DE"], ["RWE.DE", "RWE", "utilities", "DE"],
    ] as const
  ).map(([symbol, name, group, country]): Company => ({ symbol, name, group, bucket: "eu", country })),

  // Ukraine — foreign listings. bucket "row" so Worldwide counts each company once.
  ...(
    [
      ["MHPC.L", "MHP", "consumer", "Ukrainian company, London listing — not the domestic UX market."],
      ["KER.WA", "Kernel", "consumer", "Ukrainian company, Warsaw listing — not the domestic UX market."],
      ["AST.WA", "Astarta", "consumer", "Ukrainian company, Warsaw listing — not the domestic UX market."],
      ["IMC.WA", "IMC", "consumer", "Ukrainian company, Warsaw listing — not the domestic UX market."],
    ] as const
  ).map(([symbol, name, group, listingNote]): Company => ({ symbol, name, group, bucket: "row", country: "UA", listingNote })),

  // Rest of world (Worldwide view only): the companies worth about 90 billion dollars or more, because these exchanges publish no open list.
  ...(
    [
      ["2330.TW", "TSMC", "technology", "TW"], ["005930.KS", "Samsung Electronics", "technology", "KR"], ["6758.T", "Sony", "technology", "JP"], ["000660.KS", "SK hynix", "technology", "KR"], ["2454.TW", "MediaTek", "technology", "TW"], ["2317.TW", "Foxconn", "technology", "TW"], ["6857.T", "Advantest", "technology", "JP"], ["6861.T", "Keyence", "technology", "JP"], ["8035.T", "Tokyo Electron", "technology", "JP"], ["ARM", "Arm Holdings", "technology", "GB"], ["SHOP.TO", "Shopify", "technology", "CA"], ["TCS.NS", "Tata Consultancy Services", "technology", "IN"],
      ["9984.T", "SoftBank Group", "communications", "JP"], ["9432.T", "NTT", "communications", "JP"], ["BHARTIARTL.NS", "Bharti Airtel", "communications", "IN"],
      ["6501.T", "Hitachi", "industrials", "JP"], ["8058.T", "Mitsubishi Corporation", "industrials", "JP"], ["8001.T", "ITOCHU", "industrials", "JP"], ["6098.T", "Recruit", "industrials", "JP"], ["RR.L", "Rolls-Royce", "industrials", "GB"], ["ABBN.SW", "ABB", "industrials", "CH"],
      ["7203.T", "Toyota", "consumer", "JP"], ["NESN.SW", "Nestlé", "consumer", "CH"], ["9983.T", "Fast Retailing", "consumer", "JP"], ["ULVR.L", "Unilever", "consumer", "GB"], ["BATS.L", "British American Tobacco", "consumer", "GB"], ["CFR.SW", "Richemont", "consumer", "CH"],
      ["8306.T", "Mitsubishi UFJ", "financials", "JP"], ["HDFCBANK.NS", "HDFC Bank", "financials", "IN"], ["HSBA.L", "HSBC", "financials", "GB"], ["RY.TO", "Royal Bank of Canada", "financials", "CA"], ["CBA.AX", "Commonwealth Bank", "financials", "AU"],
      ["8316.T", "Sumitomo Mitsui Financial", "financials", "JP"], ["8411.T", "Mizuho", "financials", "JP"], ["8766.T", "Tokio Marine", "financials", "JP"], ["ICICIBANK.NS", "ICICI Bank", "financials", "IN"], ["SBIN.NS", "State Bank of India", "financials", "IN"], ["UBSG.SW", "UBS", "financials", "CH"], ["ZURN.SW", "Zurich Insurance", "financials", "CH"], ["CB", "Chubb", "financials", "CH"], ["D05.SI", "DBS", "financials", "SG"], ["1299.HK", "AIA", "financials", "HK"], ["1120.SR", "Al Rajhi Bank", "financials", "SA"],
      ["TD.TO", "Toronto-Dominion Bank", "financials", "CA"], ["BN.TO", "Brookfield", "financials", "CA"], ["BMO.TO", "Bank of Montreal", "financials", "CA"], ["BNS.TO", "Scotiabank", "financials", "CA"], ["CM.TO", "CIBC", "financials", "CA"],
      ["2222.SR", "Saudi Aramco", "energy", "SA"], ["SHEL.L", "Shell", "energy", "GB"], ["RELIANCE.NS", "Reliance Industries", "energy", "IN"], ["BP.L", "BP", "energy", "GB"], ["ENB.TO", "Enbridge", "energy", "CA"], ["CNQ.TO", "Canadian Natural", "energy", "CA"], ["PETR4.SA", "Petrobras", "energy", "BR"], ["EQNR.OL", "Equinor", "energy", "NO"],
      ["AZN.L", "AstraZeneca", "healthcare", "GB"], ["NOVN.SW", "Novartis", "healthcare", "CH"], ["RO.SW", "Roche", "healthcare", "CH"], ["GSK.L", "GSK", "healthcare", "GB"],
      ["BHP.AX", "BHP", "materials", "AU"], ["RIO.L", "Rio Tinto", "materials", "GB"], ["VALE3.SA", "Vale", "materials", "BR"],
    ] as const
  ).map(([symbol, name, group, country]): Company => ({ symbol, name, group, bucket: "row", country })),
];

/**
 * Sweden is inside the EU bucket, Ukraine inside the rest-of-world bucket.
 * Country views filter by domicile so Worldwide still counts each company once.
 */
export function fitsRegion(company: Company, region: RegionId): boolean {
  if (region === "world") return true;
  if (region === "se") return company.country === "SE";
  if (region === "ua") return company.country === "UA";
  return company.bucket === region;
}

/** The AI page's companies. The markets page ranks whole exchanges instead, see services/listings.ts. */
export const aiCompaniesFor = (region: RegionId): Company[] => AI_COMPANIES.filter((company) => fitsRegion(company, region));
