import type { L10n } from "@/lib/types";

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export interface GuideCard {
  id: string;
  emoji: string;
  title: L10n;
  points: L10n[];
  /** Columns drawn under the points, for rules that come in steps. */
  steps?: { caption: L10n; unit: "months" | "percent"; columns: { tick: L10n; value: number }[] };
  links: { text: string; url: string }[];
}

/** The day the rules below were last compared with the official pages. */
export const CHECKED = "2026-12-27";

const years = (n: string) => t(`${n} y`, `${n} р.`, `${n} г.`);

export const GUIDE: GuideCard[] = [
  {
    id: "notice", emoji: "⏳", title: t("Notice period", "Строк попередження про звільнення", "Срок предупреждения об увольнении"),
    points: [
      t("Every permanent job has at least one month of notice, for both sides. The employer's grows with your years at the company.", "За безстроковим договором обидві сторони попереджають щонайменше за місяць. Для роботодавця строк зростає зі стажем у компанії.", "По бессрочному договору обе стороны предупреждают минимум за месяц. Для работодателя срок растёт со стажем в компании."),
      t("A contract or a collective agreement can give you more.", "Договір або колективна угода можуть дати більше.", "Договор или коллективное соглашение могут дать больше."),
    ],
    steps: {
      caption: t("Months, by years at the company", "Місяців, за стажем у компанії", "Месяцев, по стажу в компании"),
      unit: "months",
      columns: [{ tick: years("0"), value: 1 }, { tick: years("2"), value: 2 }, { tick: years("4"), value: 3 }, { tick: years("6"), value: 4 }, { tick: years("8"), value: 5 }, { tick: years("10"), value: 6 }],
    },
    links: [{ text: "LAS, riksdagen.se", url: "https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-198280-om-anstallningsskydd_sfs-1982-80/" }],
  },
  {
    id: "akassa", emoji: "🛟", title: t("Unemployment insurance (a-kassa)", "Страхування від безробіття (a-kassa)", "Страхование от безработицы (a-kassa)"),
    points: [
      t("Join as soon as you start working: the pay-out depends on how long you have been a member. Up to 80% after 12 months, 60% after 6, 50% before that.", "Вступайте, щойно почнете працювати: виплата залежить від стажу членства. До 80% після 12 місяців, 60% після 6, до того 50%.", "Вступайте, как только начнёте работать: выплата зависит от стажа членства. До 80% после 12 месяцев, 60% после 6, до того 50%."),
      t("At most 27,200\u00a0kr a month before tax, for up to 300 days.", "Не більше 27\u00a0200\u00a0kr на місяць до податку, до 300 днів.", "Не больше 27\u00a0200\u00a0kr в месяц до налога, до 300 дней."),
      t("You need an income of 120,000\u00a0kr in 12 months, with at least 11,000\u00a0kr in four of them.", "Потрібен дохід 120\u00a0000\u00a0kr за 12 місяців, з них у чотирьох щонайменше 11\u00a0000\u00a0kr.", "Нужен доход 120\u00a0000\u00a0kr за 12 месяцев, из них в четырёх минимум 11\u00a0000\u00a0kr."),
    ],
    steps: {
      caption: t("Share of the pay, by day of the pay-out", "Частка зарплати, за днями виплат", "Доля зарплаты, по дням выплат"),
      unit: "percent",
      columns: [{ tick: t("1-100", "1-100", "1-100"), value: 80 }, { tick: t("101-200", "101-200", "101-200"), value: 70 }, { tick: t("201-300", "201-300", "201-300"), value: 65 }],
    },
    links: [{ text: "sverigesakassor.se", url: "https://www.sverigesakassor.se/sv/sok-ersattning/villkor-for-ersattning" }],
  },
  {
    id: "contract", emoji: "📝", title: t("Contract and pay", "Договір і зарплата", "Договор и зарплата"),
    points: [
      t("A trial period lasts six months at most.", "Випробувальний термін триває щонайбільше шість місяців.", "Испытательный срок длится максимум шесть месяцев."),
      t("The law sets no minimum wage. Collective agreements do, so ask whether the company has one (kollektivavtal).", "Мінімальної зарплати за законом немає, її визначають колективні угоди. Запитайте, чи має компанія kollektivavtal.", "Минимальной зарплаты по закону нет, её задают коллективные соглашения. Спросите, есть ли у компании kollektivavtal."),
    ],
    links: [
      { text: "LAS, riksdagen.se", url: "https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-198280-om-anstallningsskydd_sfs-1982-80/" },
      { text: "Medlingsinstitutet, mi.se", url: "https://mi.se/english/swedish-national-mediation-office/wage-formation" },
    ],
  },
  {
    id: "leave", emoji: "🌴", title: t("Holiday and sick pay", "Відпустка й лікарняний", "Отпуск и больничный"),
    points: [
      t("At least 25 days of holiday a year.", "Щонайменше 25 днів відпустки на рік.", "Минимум 25 дней отпуска в год."),
      t("The employer pays 80% of the salary for the first 14 days of illness, minus one fifth of an average week's sick pay. A doctor's note is needed after 7 days.", "Перші 14 днів хвороби роботодавець платить 80% зарплати, мінус п’ята частина тижневих лікарняних. Довідка потрібна після 7 днів.", "Первые 14 дней болезни работодатель платит 80% зарплаты, минус пятая часть недельных больничных. Справка нужна после 7 дней."),
    ],
    links: [
      { text: "Semesterlagen, riksdagen.se", url: "https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/semesterlag-1977480_sfs-1977-480/" },
      { text: "forsakringskassan.se", url: "https://www.forsakringskassan.se/arbetsgivare/sjukdom-och-skada/sjuklon" },
    ],
  },
  {
    id: "permit", emoji: "🛂", title: t("Work permit, if you need one", "Дозвіл на роботу, якщо він потрібен", "Разрешение на работу, если оно нужно"),
    points: [
      t("Since June 2026 the pay has to be at least 34,470\u00a0kr a month, 90% of the median.", "Із червня 2026 зарплата має бути щонайменше 34\u00a0470\u00a0kr на місяць, це 90% медіани.", "С июня 2026 зарплата должна быть минимум 34\u00a0470\u00a0kr в месяц, это 90% медианы."),
      t("For an EU Blue Card: 53,625\u00a0kr.", "Для Блакитної карти ЄС: 53\u00a0625\u00a0kr.", "Для Голубой карты ЕС: 53\u00a0625\u00a0kr."),
    ],
    links: [{ text: "migrationsverket.se", url: "https://www.migrationsverket.se/en/word-explanations/salary-requirements-for-a-work-permit.html" }],
  },
  {
    id: "study", emoji: "🎓", title: t("Paid study in mid-career", "Навчання з виплатою посеред кар’єри", "Учёба с выплатой в середине карьеры"),
    points: [
      t("Omställningsstudiestöd pays 80% of the income, up to 5,995\u00a0kr a week in 2027.", "Omställningsstudiestöd покриває 80% доходу, до 5\u00a0995\u00a0kr на тиждень у 2027 році.", "Omställningsstudiestöd покрывает 80% дохода, до 5\u00a0995\u00a0kr в неделю в 2027 году."),
      t("For ages 27 to 63 with 8 years of work in the last 14, and 12 months in the last 24.", "Для віку 27-63 роки: 8 років роботи за останні 14 і 12 місяців за останні 24.", "Для возраста 27-63 года: 8 лет работы за последние 14 и 12 месяцев за последние 24."),
    ],
    links: [{ text: "csn.se", url: "https://www.csn.se/bidrag-och-lan/omstallningsstudiestod-for-dig-mitt-i-arbetslivet/villkor-for-att-fa-omstallningsstudiestod.html" }],
  },
  {
    id: "search", emoji: "🔗", title: t("Where to look", "Де шукати", "Где искать"),
    points: [
      t("Platsbanken: the largest official list. The Hub: startups. EURES: moving from another EU country. Jobbsprånget: internships for academics born abroad.", "Platsbanken: найбільший офіційний список. The Hub: стартапи. EURES: переїзд з іншої країни ЄС. Jobbsprånget: стажування для фахівців з вищою освітою, народжених за кордоном.", "Platsbanken: крупнейший официальный список. The Hub: стартапы. EURES: переезд из другой страны ЕС. Jobbsprånget: стажировки для специалистов с высшим образованием, родившихся за границей."),
    ],
    links: [
      { text: "Platsbanken", url: "https://arbetsformedlingen.se/platsbanken/" },
      { text: "The Hub", url: "https://thehub.io/jobs" },
      { text: "EURES", url: "https://eures.europa.eu/index_en" },
      { text: "Jobbsprånget", url: "https://www.jobbspranget.se/" },
    ],
  },
];
