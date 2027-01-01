import { ACTIVITY_INDICATORS } from "./indicators.activity";
import { INDEX_INDICATORS } from "./indicators.indices";
import { RESOURCE_INDICATORS } from "./indicators.resources";
import { INNOVATION_INDICATORS } from "./indicators.innovation";
import { LUXURY_INDICATORS } from "./indicators.luxury";
import { METAL_INDICATORS } from "./indicators.metals";
import {
  bisRate, eurostat, fred, gprc, imf, l, NA_NBS, NA_WORLD, oecdCli, owidDeaths, seStat, wb, wbAll, yahooDrawdown,
  type IndicatorDef,
} from "./builders";

export { REGION_GAP, type IndicatorDef } from "./builders";

// --- Catalog --------------------------------------------------------------------------------

/** Both are in percent, so they share a chart. When the lines meet, there is a job for everyone who looks for one. */
const unemployed = { label: "Unemployment", unit: "%" };
const openJobs = { label: "Open jobs", unit: "%" };

export const UNEMPLOYMENT = {
  us: fred("UNRATE", "Unemployment rate (BLS)", "%", "M", "United States"),
  eu: eurostat("une_rt_m", { s_adj: "SA", age: "TOTAL", sex: "T", unit: "PC_ACT" }, "Unemployment rate, SA", "% of labour force", "M"),
  se: seStat("une_rt_m", { s_adj: "SA", age: "TOTAL", sex: "T", unit: "PC_ACT" }, "Unemployment rate, SA", "% of labour force", "M"),
};
const VACANCY = { s_adj: "SA", nace_r2_1: "B-T", sizeclas: "TOTAL", indic_em: "JVR" };

const CORE: IndicatorDef[] = [
  {
    key: "gdp_growth",
    title: l("Economic growth (GDP)", "Економічне зростання (ВВП)", "Экономический рост (ВВП)"),
    regions: {
      us: [fred("A191RL1Q225SBEA", "Real GDP, q/q SAAR", "% (annualised)", "Q", "United States")],
      cn: [wb("CHN", "NY.GDP.MKTP.KD.ZG", "% y/y", { note: "Annual data. Quarterly y/y GDP is published by NBS China but not integrated." })],
      eu: [eurostat("namq_10_gdp", { unit: "CLV_PCH_SM", s_adj: "SCA", na_item: "B1GQ" }, "Real GDP, y/y (same quarter)", "% y/y", "Q")],
      world: [wb("WLD", "NY.GDP.MKTP.KD.ZG", "% y/y")],
      se: [seStat("namq_10_gdp", { unit: "CLV_PCH_SM", s_adj: "SCA", na_item: "B1GQ" }, "Real GDP, y/y (same quarter)", "% y/y", "Q")],
      ua: [wb("UKR", "NY.GDP.MKTP.KD.ZG", "% y/y", { note: "Annual. A quarterly series is not integrated." })],
    },
    compare: wbAll("NY.GDP.MKTP.KD.ZG", "% y/y"),
  },
  {
    key: "job_market",
    start: "us",
    title: l("Unemployment and open jobs", "Безробіття та вакансії", "Безработица и вакансии"),
    regions: {
      us: [{ ...UNEMPLOYMENT.us, ...unemployed }, { ...fred("JTSJOR", "Job openings rate (JOLTS)", "% of jobs", "M", "United States", { lag: 38 }), ...openJobs }],
      cn: [wb("CHN", "SL.UEM.TOTL.ZS", "% of labour force", { note: "ILO modelled estimate, annual." })],
      eu: [{ ...UNEMPLOYMENT.eu, ...unemployed }, { ...eurostat("jvs_q_r21", VACANCY, "Job vacancy rate", "% of jobs", "Q", { lag: 80 }), ...openJobs }],
      // No monthly world figure exists. The OECD's covers its 38 member countries and says so.
      world: [{
        provider: "oecd", flow: "OECD.SDD.TPS,DSD_LFS@DF_IALFS_UNE_M,1.0", key: "OECD.UNE_LF_M.PT_LF_SUB._Z.Y._T.Y_GE15._Z.M", area: "OECD",
        label: "Unemployment, OECD", unit: "% of labour force", freq: "M", geography: "OECD (38 countries)", lag: 45,
      }],
      se: [{ ...UNEMPLOYMENT.se, ...unemployed }, { ...seStat("jvs_q_r21", VACANCY, "Job vacancy rate", "% of jobs", "Q", { lag: 80 }), ...openJobs }],
      ua: [wb("UKR", "SL.UEM.TOTL.ZS", "% of labour force", { note: "ILO modelled estimate, annual. It can lag the monthly series used for other regions." })],
    },
    compare: wbAll("SL.UEM.TOTL.ZS", "% of labour force"),
  },
  {
    key: "consumer_confidence",
    title: l("Consumer confidence", "Споживча довіра", "Потребительское доверие"),
    regions: {
      us: [fred("UMCSENT", "University of Michigan consumer sentiment", "index, 1966 Q1 = 100", "M", "United States")],
      eu: [eurostat("ei_bsco_m", { indic: "BS-CSMCI", s_adj: "SA", unit: "BAL" }, "Consumer confidence indicator", "balance, pp", "M")],
      se: [seStat("ei_bsco_m", { indic: "BS-CSMCI", s_adj: "SA", unit: "BAL" }, "Consumer confidence indicator", "balance, pp", "M")],
    },
    unavailable: { cn: NA_NBS, world: NA_WORLD },
  },

  // --- Geopolitics ---
  {
    key: "gpr",
    title: l("War news by country", "Новини про війну за країнами", "Новости о войне по странам"),
    regions: {
      us: [gprc("USA", "United States")],
      cn: [gprc("CHN", "China")],
      eu: [gprc("DEU", "Germany"), gprc("FRA", "France"), gprc("ITA", "Italy"), gprc("ESP", "Spain"), gprc("POL", "Poland"), gprc("NLD", "Netherlands")],
      se: [gprc("SWE", "Sweden")],
      ua: [gprc("UKR", "Ukraine")],
      world: [
        { provider: "gpr", column: "GPR", label: "Global GPR", unit: "index, 1985–2019 = 100", freq: "M", geography: "World" },
        { provider: "gpr", column: "GPRT", label: "GPR — threats", unit: "index, 1985–2019 = 100", freq: "M", geography: "World" },
        { provider: "gpr", column: "GPRA", label: "GPR — acts", unit: "index, 1985–2019 = 100", freq: "M", geography: "World" },
      ],
    },
  },
  {
    key: "conflict_deaths",
    title: l("Deaths in armed conflicts", "Загиблі у збройних конфліктах", "Погибшие в вооружённых конфликтах"),
    regions: {
      world: [
        owidDeaths("World", "World"),
        owidDeaths("Africa (UCDP)", "Africa"),
        owidDeaths("Americas (UCDP)", "Americas"),
        owidDeaths("Asia and Oceania (UCDP)", "Asia & Oceania"),
        owidDeaths("Europe (UCDP)", "Europe (geographic)"),
        owidDeaths("Middle East (UCDP)", "Middle East"),
      ],
    },
    unavailable: {
      us: l("UCDP records conflicts by location, not by involved country. See the Worldwide view.", "UCDP фіксує конфлікти за місцем, а не за країнами-учасницями. Див. світовий вигляд.", "UCDP фиксирует конфликты по месту, а не по странам-участницам. См. мировой вид."),
      cn: l("UCDP records conflicts by location, not by involved country. See the Worldwide view.", "UCDP фіксує конфлікти за місцем, а не за країнами-учасницями. Див. світовий вигляд.", "UCDP фиксирует конфликты по месту, а не по странам-участницам. См. мировой вид."),
      eu: l("UCDP has no EU-27 region; its 'Europe' region is geographic (incl. Russia & Ukraine) and is shown in the Worldwide view.", "UCDP не має регіону ЄС-27; його «Європа» географічна (з Росією та Україною) і показана у світовому вигляді.", "У UCDP нет региона ЕС-27; его «Европа» географическая (с Россией и Украиной) и показана в мировом виде."),
      se: l("UCDP's open regional file has no Sweden series. The geographic 'Europe' total is not Sweden.", "У відкритому регіональному файлі UCDP немає ряду для Швеції. Географічна «Європа» — це не Швеція.", "В открытом региональном файле UCDP нет ряда для Швеции. Географическая «Европа» — это не Швеция."),
      ua: l("UCDP's open regional file has no Ukraine series. The geographic 'Europe' total includes Russia and is not Ukraine.", "У відкритому регіональному файлі UCDP немає ряду для України. Географічна «Європа» включає Росію і не є Україною.", "В открытом региональном файле UCDP нет ряда для Украины. Географическая «Европа» включает Россию и не является Украиной."),
    },
  },
  {
    key: "epu",
    title: l("Economic uncertainty", "Економічна невизначеність", "Экономическая неопределённость"),
    regions: {
      us: [fred("USEPUINDXM", "US EPU (news-based)", "index", "M", "United States")],
      eu: [fred("EUEPUINDXM", "European EPU (DE, FR, IT, ES, UK)", "index", "M", "Europe (5 countries incl. UK)", { note: "Not EU-27: includes the UK and only 4 EU members." })],
      world: [fred("GEPUCURRENT", "Global EPU (GDP-weighted)", "index", "M", "World (21 countries)")],
    },
    unavailable: {
      cn: l("The FRED copy of China's EPU index stopped updating in 2019; a current mainland index is not integrated.", "Копія індексу EPU Китаю у FRED не оновлюється з 2019 року; актуальний індекс не інтегровано.", "Копия индекса EPU Китая в FRED не обновляется с 2019 года; актуальный индекс не интегрирован."),
    },
  },

  // --- Recession & stress ---
  {
    key: "yield_curve",
    baseline: 0,
    title: l("Yield curve", "Крива дохідності", "Кривая доходности"),
    regions: {
      us: [
        fred("T10Y2Y", "10-year minus 2-year Treasury", "pp", "D", "United States"),
        fred("T10Y3M", "10-year minus 3-month Treasury", "pp", "D", "United States"),
      ],
      eu: [{
        provider: "ecb", flow: "YC", key: "B.U2.EUR.4F.G_N_A.SV_C_YM.SRS_10Y_2Y",
        label: "Euro area AAA curve, 10y minus 2y", unit: "pp", freq: "D", geography: "Euro area",
        note: "Euro area AAA-rated government bonds — not all EU-27.",
      }],
    },
    unavailable: {
      cn: l("No open, maintained China government yield-curve series is integrated.", "Відкритої актуальної серії кривої дохідності Китаю не інтегровано.", "Открытой актуальной серии кривой доходности Китая не интегрировано."),
      world: NA_WORLD,
      se: l("No open Sweden yield-curve spread is integrated. The 10-year yield is on the prices page.", "Відкритий спред кривої дохідності Швеції не інтегровано. 10-річна дохідність є на сторінці цін.", "Открытый спред кривой доходности Швеции не интегрирован. 10-летняя доходность есть на странице цен."),
      ua: l("No open Ukraine yield-curve spread is integrated.", "Відкритий спред кривої дохідності України не інтегровано.", "Открытый спред кривой доходности Украины не интегрирован."),
    },
  },
  {
    key: "cli",
    baseline: 100,
    title: l("Early signal for the economy (OECD)", "Ранній сигнал для економіки (ОЕСР)", "Ранний сигнал для экономики (ОЭСР)"),
    regions: {
      us: [oecdCli("USA", "United States", [{ provider: "fred", id: "USALOLITOAASTSAM" }])],
      cn: [oecdCli("CHN", "China", [{ provider: "fred", id: "CHNLOLITOAASTSAM" }])],
      world: [oecdCli("G20", "G20", [{ provider: "dbnomics", path: "OECD/DSD_STES@DF_CLI/G20.M.LI.IX._Z.AA.IX._Z.H" }])],
    },
    unavailable: {
      eu: l("The OECD API currently returns no EU or euro-area CLI. See the EU economic sentiment indicator instead.", "API ОЕСР зараз не повертає CLI для ЄС чи єврозони. Див. індикатор економічних настроїв ЄС.", "API ОЭСР сейчас не возвращает CLI для ЕС или еврозоны. См. индикатор экономических настроений ЕС."),
      se: l("A Sweden CLI request to the OECD API failed, so it is not shown.", "Запит CLI для Швеції до API ОЕСР завершився помилкою, тому ряд не показано.", "Запрос CLI для Швеции к API ОЭСР завершился ошибкой, поэтому ряд не показан."),
      ua: l("Ukraine is not an OECD member, and this indicator is not published for it.", "Україна не є членом ОЕСР, і цей індикатор для неї не публікується.", "Украина не является членом ОЭСР, и этот индикатор для неё не публикуется."),
    },
  },
  {
    key: "sentiment",
    baseline: 100,
    title: l("Economic mood in the EU", "Економічні настрої в ЄС", "Экономические настроения в ЕС"),
    regions: {
      eu: [eurostat("ei_bssi_m_r2", { indic: "BS-ESI-I", s_adj: "SA" }, "Economic sentiment indicator", "index, long-term avg = 100", "M")],
      se: [seStat("ei_bssi_m_r2", { indic: "BS-ESI-I", s_adj: "SA" }, "Economic sentiment indicator", "index, long-term avg = 100", "M")],
    },
    unavailable: {
      us: l("This is an EU survey. For the US, see consumer confidence or the OECD CLI.", "Це опитування ЄС. Для США див. споживчу довіру або CLI ОЕСР.", "Это опрос ЕС. Для США см. потребительское доверие или CLI ОЭСР."),
      cn: l("This is an EU survey. For China, see the OECD CLI.", "Це опитування ЄС. Для Китаю див. CLI ОЕСР.", "Это опрос ЕС. Для Китая см. CLI ОЭСР."),
      world: l("This is an EU survey. For a global view, see the OECD G20 CLI.", "Це опитування ЄС. Для світу див. CLI ОЕСР для G20.", "Это опрос ЕС. Для мира см. CLI ОЭСР для G20."),
    },
  },
  {
    key: "credit_spreads",
    title: l("Risk premium on company debt", "Премія за ризик боргів компаній", "Премия за риск долгов компаний"),
    regions: {
      us: [
        fred("BAMLH0A0HYM2", "ICE BofA US High Yield OAS", "pp", "D", "United States"),
        fred("BAA10Y", "Moody's Baa corporate yield minus 10-year Treasury", "pp", "D", "United States", { note: "Investment-grade bonds. Shown because its history goes back to 1986." }),
      ],
      eu: [fred("BAMLHE00EHYIOAS", "ICE BofA Euro High Yield OAS", "pp", "D", "Euro-denominated bonds", { note: "Euro-denominated bonds of any issuer — not EU-27 only." })],
      world: [fred("BAMLEMHBHYCRPIOAS", "ICE BofA Emerging Markets High Yield Corporate OAS", "pp", "D", "Emerging markets", { note: "Emerging-market corporate bonds, not a world aggregate." })],
    },
    unavailable: {
      cn: l("No open China high-yield spread series is available.", "Відкритої серії спредів високодохідних облігацій Китаю немає.", "Открытой серии спредов высокодоходных облигаций Китая нет."),
    },
  },

  // --- Inflation & rates ---
  {
    key: "cpi",
    title: l("Inflation", "Інфляція", "Инфляция"),
    regions: {
      us: [fred("CPIAUCNS", "CPI-U, all items, y/y", "% y/y", "M", "United States", { transform: "yoy" })],
      cn: [{ provider: "bis", file: "LONG_CPI", key: "M:CN:771", label: "CPI, y/y (NBS via BIS)", unit: "% y/y", freq: "M", geography: "China", lag: 45 }],
      eu: [eurostat("prc_hicp_minr", { unit: "RCH_A", coicop18: "TOTAL" }, "HICP, all items, y/y", "% y/y", "M")],
      // The World Bank's world figure is yearly. The G20 make up about 85% of world output and report every month.
      world: [{ provider: "oecd", flow: "OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,1.0", key: "G20+OECD.M.N.CPI.PA._T.N.GY", area: "G20", label: "Consumer prices, G20, y/y", unit: "% y/y", freq: "M", geography: "G20", lag: 45 }],
      se: [seStat("prc_hicp_minr", { unit: "RCH_A", coicop18: "TOTAL" }, "HICP, all items, y/y", "% y/y", "M")],
      ua: [wb("UKR", "FP.CPI.TOTL.ZG", "% y/y", { note: "World Bank annual CPI. A monthly official series is not integrated." })],
    },
    compare: wbAll("FP.CPI.TOTL.ZG", "% y/y"),
  },
  {
    key: "policy_rate",
    title: l("Central bank rates", "Ставки центробанків", "Ставки центробанков"),
    regions: {
      us: [fred("DFEDTARU", "Fed funds target, upper bound", "%", "D", "United States")],
      cn: [bisRate("CN", "China (PBoC 1y LPR)", "China")],
      eu: [{ provider: "ecb", flow: "FM", key: "D.U2.EUR.4F.KR.DFR.LEV", label: "ECB deposit facility rate", unit: "%", freq: "D", geography: "Euro area", note: "Euro area only. Sweden keeps its own Riksbank rate." }],
      se: [bisRate("SE", "Sweden (Riksbank policy rate)", "Sweden")],
      world: [bisRate("US", "United States"), bisRate("XM", "Euro area"), bisRate("CN", "China"), bisRate("JP", "Japan"), bisRate("GB", "United Kingdom"), bisRate("IN", "India")],
    },
    unavailable: {
      ua: l("The BIS central-bank policy-rate dataset has no Ukraine series.", "У датасеті ставок центробанків BIS немає ряду для України.", "В датасете ставок центробанков BIS нет ряда для Украины."),
    },
    compare: [bisRate("US", "United States"), bisRate("XM", "Euro area"), bisRate("CN", "China"), bisRate("JP", "Japan"), bisRate("GB", "United Kingdom"), bisRate("IN", "India")],
  },
  {
    key: "bond_yield",
    title: l("Government borrowing cost", "Вартість державних позик", "Стоимость государственных займов"),
    regions: {
      us: [fred("DGS10", "10-year Treasury yield", "%", "D", "United States")],
      eu: [eurostat("irt_lt_mcby_m", {}, "EMU convergence criterion 10y yield (EU-27)", "%", "M")],
      se: [seStat("irt_lt_mcby_m", {}, "Long-term government bond yield", "%", "M")],
    },
    unavailable: {
      cn: l("No maintained open series for China's 10-year yield is integrated.", "Відкритої актуальної серії 10-річної дохідності Китаю не інтегровано.", "Открытой актуальной серии 10-летней доходности Китая не интегрировано."),
      world: NA_WORLD,
      ua: l("No open Ukraine government yield series is integrated.", "Відкриту серію дохідності держоблігацій України не інтегровано.", "Открытая серия доходности гособлигаций Украины не интегрирована."),
    },
  },
  {
    key: "inflation_expectations",
    title: l("Inflation expectations", "Інфляційні очікування", "Инфляционные ожидания"),
    regions: {
      us: [
        fred("T10YIE", "10-year breakeven inflation", "%", "D", "United States"),
        fred("EXPINF1YR", "1-year expected inflation (Cleveland Fed)", "%", "M", "United States"),
      ],
    },
    unavailable: {
      cn: l("No open market-based or survey series is available.", "Відкритої ринкової або опитувальної серії немає.", "Открытой рыночной или опросной серии нет."),
      eu: l("ECB Survey of Professional Forecasters data is not integrated yet.", "Дані опитування професійних прогнозистів ЄЦБ ще не інтегровано.", "Данные опроса профессиональных прогнозистов ЕЦБ ещё не интегрированы."),
      world: NA_WORLD,
    },
  },

  // --- Debt ---
  {
    key: "gov_debt",
    title: l("Government debt", "Державний борг", "Государственный долг"),
    regions: {
      us: [
        imf("USA", "GGXWDG_NGDP", "% of GDP"),
        fred("GFDEGDQ188S", "Federal debt (central government), % of GDP", "% of GDP", "Q", "United States", { note: "Central (federal) government only." }),
      ],
      cn: [imf("CHN", "GGXWDG_NGDP", "% of GDP")],
      eu: [eurostat("gov_10q_ggdebt", { unit: "PC_GDP", sector: "S13", na_item: "GD" }, "General government gross debt (Maastricht)", "% of GDP", "Q")],
      se: [seStat("gov_10q_ggdebt", { unit: "PC_GDP", sector: "S13", na_item: "GD" }, "General government gross debt (Maastricht)", "% of GDP", "Q")],
      ua: [imf("UKR", "GGXWDG_NGDP", "% of GDP")],
      world: [imf("G110", "GGXWDG_NGDP", "% of GDP"), imf("G200", "GGXWDG_NGDP", "% of GDP")],
    },
    compare: [imf("USA", "GGXWDG_NGDP", "% of GDP"), imf("CHN", "GGXWDG_NGDP", "% of GDP"), imf("G998", "GGXWDG_NGDP", "% of GDP"), imf("SWE", "GGXWDG_NGDP", "% of GDP"), imf("UKR", "GGXWDG_NGDP", "% of GDP"), imf("G110", "GGXWDG_NGDP", "% of GDP"), imf("G200", "GGXWDG_NGDP", "% of GDP")],
  },

  // --- Volatility ---
  {
    key: "vix",
    title: l("Expected market swings (VIX)", "Очікувані коливання ринку (VIX)", "Ожидаемые колебания рынка (VIX)"),
    regions: { us: [fred("VIXCLS", "CBOE VIX", "index points", "D", "United States")] },
    unavailable: {
      cn: l("The CBOE China ETF volatility index was discontinued in 2022.", "Індекс волатильності CBOE China ETF припинено у 2022 році.", "Индекс волатильности CBOE China ETF прекращён в 2022 году."),
      eu: l("VSTOXX is licensed by STOXX and not available from an open source here.", "VSTOXX ліцензується STOXX і недоступний з відкритого джерела.", "VSTOXX лицензируется STOXX и недоступен из открытого источника."),
      world: l("There is no global implied-volatility index. See equity drawdowns or the US VIX.", "Глобального індексу очікуваної волатильності немає. Див. просідання ринків або VIX США.", "Глобального индекса ожидаемой волатильности нет. См. просадки рынков или VIX США."),
      se: l("No open Sweden implied-volatility index is integrated. See the OMX Stockholm drawdown.", "Відкритий індекс очікуваної волатильності Швеції не інтегровано. Див. просідання OMX Stockholm.", "Открытый индекс ожидаемой волатильности Швеции не интегрирован. См. просадку OMX Stockholm."),
      ua: l("No open Ukraine implied-volatility index is integrated.", "Відкритий індекс очікуваної волатильності України не інтегровано.", "Открытый индекс ожидаемой волатильности Украины не интегрирован."),
    },
  },
  {
    key: "drawdown",
    ink: "red",
    title: l("Distance from record high", "Відстань від рекорду", "Расстояние от рекорда"),
    regions: {
      us: [yahooDrawdown("^GSPC", "S&P 500", "United States")],
      cn: [yahooDrawdown("510300.SS", "CSI 300 (via ETF 510300)", "China (mainland)", "CSI 300 index data is not available from the provider; the Huatai-PineBridge CSI 300 ETF is used as a proxy.")],
      eu: [yahooDrawdown("^STOXX50E", "EURO STOXX 50", "Euro area", "Euro area blue chips — not all EU-27.")],
      world: [yahooDrawdown("^990100-USD-STRD", "MSCI World", "Developed markets", "Developed markets only (no emerging markets)."), yahooDrawdown("ACWI", "MSCI ACWI (via iShares ETF)", "World", "ETF proxy, developed + emerging markets.")],
      se: [yahooDrawdown("^OMX", "OMX Stockholm 30", "Sweden")],
    },
    unavailable: {
      ua: l("No Ukraine equity index is available from the price provider, so a national drawdown is not shown.", "Постачальник цін не має українського фондового індексу, тому національне просідання не показано.", "У поставщика цен нет украинского фондового индекса, поэтому национальная просадка не показана."),
    },
  },
];

export const INDICATORS: IndicatorDef[] = [...CORE, ...RESOURCE_INDICATORS, ...ACTIVITY_INDICATORS, ...INNOVATION_INDICATORS, ...LUXURY_INDICATORS, ...METAL_INDICATORS, ...INDEX_INDICATORS];

const BY_KEY = new Map(INDICATORS.map((i) => [i.key, i]));

export function getIndicator(key: string): IndicatorDef | undefined {
  return BY_KEY.get(key);
}
