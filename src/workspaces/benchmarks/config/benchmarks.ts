import type { L10n } from "@/lib/types";
import type { AreaId } from "./areas";
import type { SourceId } from "./sources";

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

/**
 * pct: share of tasks or points, 0 to 100. elo: rating from votes of people.
 * points: a score of its own scale. minutes: length of a task. usd: money earned.
 */
export type Unit = "pct" | "elo" | "points" | "minutes" | "usd";

export interface Benchmark {
  id: string;
  name: string;
  /** Areas it counts for. The first one is its home. */
  areas: AreaId[];
  source: SourceId;
  /** Who ran the test, when the source only passes it on. */
  by?: string;
  /** Page of the benchmark itself. */
  url: string;
  unit: Unit;
  /**
   * same: every model worked in one program, so only the model differs.
   * own: each model worked in its maker's program, so model and program are judged together.
   * none: plain questions, no program.
   */
  harness: "same" | "own" | "none";
  /** What it measures, in plain words. */
  what: L10n;
  /** What that means at work. */
  why: L10n;
  /** Conditions of the test worth knowing before trusting a small difference. */
  conditions?: L10n;
}

/*
 * To add a benchmark: describe it here and return its results from an adapter in services/sources/
 * under the same id. Pages, rankings, filters and history pick it up from there.
 */
export const BENCHMARKS: Benchmark[] = [
  // --- Software ---------------------------------------------------------------------------------
  {
    id: "terminal-bench", name: "Terminal-Bench 4.1", areas: ["software", "harness"], source: "tbench", url: "https://www.tbench.ai/leaderboard", unit: "pct", harness: "own",
    what: t("Hard tasks done only through a terminal: building, repairing servers, data, security.", "Важкі завдання лише через термінал: збирання, ремонт серверів, дані, безпека.", "Трудные задачи только через терминал: сборка, починка серверов, данные, безопасность."),
    why: t("Closest to handing a task to Claude Code or Codex and coming back for the result.", "Найближче до того, щоб дати завдання Claude Code або Codex і повернутися по результат.", "Ближе всего к тому, чтобы дать задачу Claude Code или Codex и вернуться за результатом."),
    conditions: t("About 330 runs per result. Cost is what the tokens cost.", "Близько 330 запусків на результат. Вартість означає ціну токенів.", "Около 330 запусков на результат. Стоимость означает цену токенов."),
  },
  {
    id: "frontiercode", name: "FrontierCode 2.0", areas: ["software"], source: "cognition", url: "https://cognition.com/frontiercode", unit: "pct", harness: "own",
    what: t("Repairs real issues in open source. Counts only when the change is good enough to merge.", "Виправляє справжні проблеми у відкритому коді. Зараховує, лише якщо зміну можна злити.", "Исправляет настоящие проблемы в открытом коде. Засчитывает, только если изменение можно слить."),
    why: t("Shows the quality of a pull request, not only whether the tests pass.", "Показує якість pull request, а не лише те, чи проходять тести.", "Показывает качество pull request, а не только прохождение тестов."),
    conditions: t("Run by Cognition, the maker of Devin. A change that breaks a blocking rule gets zero.", "Проводить Cognition, розробник Devin. Зміна, що порушує обов'язкову вимогу, отримує нуль.", "Проводит Cognition, разработчик Devin. Изменение, нарушающее обязательное требование, получает ноль."),
  },
  {
    id: "cursorbench", name: "CursorBench 4", areas: ["software"], source: "epoch", by: "Cursor", url: "https://cursor.com/cursorbench", unit: "pct", harness: "same",
    what: t("Unclear tasks across many files, taken from real sessions in the Cursor editor.", "Нечіткі завдання на багато файлів зі справжніх сеансів у редакторі Cursor.", "Нечёткие задачи на много файлов из настоящих сеансов в редакторе Cursor."),
    why: t("Close to everyday work in a large repository, where nobody writes a perfect task.", "Близько до щоденної роботи у великому репозиторії, де ніхто не пише ідеальних завдань.", "Близко к ежедневной работе в большом репозитории, где никто не пишет идеальных заданий."),
    conditions: t("The tasks are private and the test is run by Cursor itself.", "Завдання закриті, тест проводить сама компанія Cursor.", "Задачи закрыты, тест проводит сама компания Cursor."),
  },
  {
    id: "vibe-code", name: "Vibe Code Bench", areas: ["software"], source: "vals", url: "https://www.vals.ai/benchmarks/vibe-code-v1-1-1", unit: "pct", harness: "same",
    what: t("Builds a whole web application from a description. Then a browser checks whether it works.", "Створює цілий вебзастосунок за описом. Потім браузер перевіряє, чи він працює.", "Создаёт целое веб-приложение по описанию. Затем браузер проверяет, работает ли оно."),
    why: t("The best sign of who can start a project from an empty folder.", "Найкраща ознака того, хто зможе почати проєкт із порожньої теки.", "Лучший признак того, кто сможет начать проект с пустой папки."),
    conditions: t("It is OpenHands. Score is the average share of working functions.", "Це OpenHands. Результат означає середню частку справних функцій.", "Это OpenHands. Результат означает среднюю долю исправных функций."),
  },
  {
    id: "frontierswe", name: "FrontierSWE", areas: ["software"], source: "epoch", by: "FrontierSWE", url: "https://www.frontierswe.com/", unit: "pct", harness: "same",
    what: t("34 projects that take a person days: rewriting a system, making it faster, research.", "34 проєкти, на які людині потрібні дні: переписати систему, прискорити її, дослідити.", "34 проекта, на которые человеку нужны дни: переписать систему, ускорить её, исследовать."),
    why: t("Shows whether a model can be left alone overnight with a big task.", "Показує, чи можна залишити модель на ніч наодинці з великим завданням.", "Показывает, можно ли оставить модель на ночь наедине с большой задачей."),
    conditions: t("Up to 20 hours per task, five runs of each. The range goes from the worst to the best run.", "До 20 годин на завдання, п'ять запусків. Діапазон від найгіршого до найкращого запуску.", "До 20 часов на задачу, пять запусков. Диапазон от худшего до лучшего запуска."),
  },
  {
    id: "mirrorcode", name: "MirrorCode", areas: ["software"], source: "epoch", url: "https://epoch.ai/benchmarks/mirrorcode", unit: "pct", harness: "same",
    what: t("Rebuilds a whole program that it can only run, without seeing its code.", "Відтворює цілу програму, яку можна лише запускати, не бачачи її коду.", "Воспроизводит целую программу, которую можно только запускать, не видя её кода."),
    why: t("Tells who can port old software and keep its behaviour.", "Говорить, хто здатен перенести стару програму і зберегти її поведінку.", "Говорит, кто способен перенести старую программу и сохранить её поведение."),
  },
  {
    id: "code-migration", name: "Code Migration", areas: ["software"], source: "vals", url: "https://www.vals.ai/benchmarks/code-migration-v1-1", unit: "pct", harness: "same",
    what: t("Moves programs to another language or framework, including old COBOL.", "Переносить програми на іншу мову чи фреймворк, зокрема старий COBOL.", "Переносит программы на другой язык или фреймворк, включая старый COBOL."),
    why: t("Useful before a large upgrade or a rewrite.", "Корисно перед великим оновленням або переписуванням.", "Полезно перед большим обновлением или переписыванием."),
  },
  {
    id: "refactoring", name: "SWE Atlas: Refactoring", areas: ["software"], source: "scale", url: "https://labs.scale.com/leaderboard/sweatlas-refactoring", unit: "pct", harness: "own",
    what: t("Improves the structure of existing code without breaking it.", "Покращує будову наявного коду і нічого не ламає.", "Улучшает устройство существующего кода и ничего не ломает."),
    why: t("Close to code review and work on technical debt.", "Близько до рев'ю коду і роботи з технічним боргом.", "Близко к ревью кода и работе с техническим долгом."),
    conditions: t("Newest results are from September 2026, so the latest models are missing.", "Найновіші результати за вересень 2026, тому останніх моделей тут немає.", "Новейшие результаты за сентябрь 2026, поэтому последних моделей здесь нет."),
  },
  {
    id: "test-writing", name: "SWE Atlas: Test Writing", areas: ["software"], source: "scale", url: "https://labs.scale.com/leaderboard/sweatlas-tw", unit: "pct", harness: "own",
    what: t("Writes tests that catch real mistakes in a codebase.", "Пише тести, які ловлять справжні помилки в кодовій базі.", "Пишет тесты, которые ловят настоящие ошибки в кодовой базе."),
    why: t("Shows who finds weak places, which is what debugging needs.", "Показує, хто знаходить слабкі місця, а саме це потрібно для налагодження.", "Показывает, кто находит слабые места, а именно это нужно для отладки."),
    conditions: t("Newest results are from September 2026, so the latest models are missing.", "Найновіші результати за вересень 2026, тому останніх моделей тут немає.", "Новейшие результаты за сентябрь 2026, поэтому последних моделей здесь нет."),
  },
  {
    id: "swe-pro", name: "SWE-bench Pro V2, hard", areas: ["software"], source: "scale", url: "https://labs.scale.com/leaderboard/swe_bench_pro_v2", unit: "pct", harness: "own",
    what: t("The 51 hardest repairs in real repositories. The full set is already solved at 99%.", "51 найважче виправлення у справжніх репозиторіях. Повний набір уже розв'язано на 99%.", "51 самое трудное исправление в настоящих репозиториях. Полный набор уже решён на 99%."),
    why: t("The successor of SWE-bench Verified, which no longer tells models apart.", "Наступник SWE-bench Verified, який уже не розрізняє моделі.", "Преемник SWE-bench Verified, который уже не различает модели."),
    conditions: t("Only 51 tasks, so one task is two points. Results are from October 2026.", "Лише 51 завдання, тож одне важить два пункти. Результати за жовтень 2026.", "Всего 51 задача, поэтому одна весит два пункта. Результаты за октябрь 2026."),
  },
  // --- Agents -----------------------------------------------------------------------------------
  {
    id: "arena-agent", name: "Agent Arena", areas: ["agents"], source: "arena", url: "https://arena.ai/leaderboard/agent", unit: "points", harness: "same",
    what: t("People give agents their own tasks. The score shows how much better the work goes than average.", "Люди дають агентам власні завдання. Оцінка показує, наскільки робота йде краще за середню.", "Люди дают агентам свои задачи. Оценка показывает, насколько работа идёт лучше средней."),
    why: t("The only large test on live tasks of real people, not on prepared ones.", "Єдиний великий тест на живих завданнях людей, а не на підготовлених.", "Единственный большой тест на живых задачах людей, а не на подготовленных."),
    conditions: t("Zero is an average agent, 100 would be the most possible. Cost is the median per task.", "Нуль означає середнього агента, 100 був би максимумом. Вартість є медіаною на завдання.", "Ноль означает среднего агента, 100 был бы максимумом. Стоимость есть медиана на задачу."),
  },
  {
    id: "metr-horizon", name: "METR Time Horizon", areas: ["agents"], source: "epoch", by: "METR", url: "https://metr.org/time-horizons/", unit: "minutes", harness: "same",
    what: t("How long a task may be, counted in a person's time, for a model to finish half of them.", "Яким довгим може бути завдання в годинах людини, щоб модель виконала половину таких.", "Какой длинной может быть задача в часах человека, чтобы модель выполнила половину таких."),
    why: t("The clearest measure of autonomy: how much work you may hand over at once.", "Найзрозуміліша міра автономності: скільки роботи можна віддати за раз.", "Самая понятная мера автономности: сколько работы можно отдать за раз."),
    conditions: t("METR has published no numbers since April 2026: long tasks have become too hard to measure well.", "Від квітня 2026 METR нових чисел не публікувала, тож останніх моделей тут немає. Межі похибки дуже широкі.", "С апреля 2026 METR новых чисел не публиковала, поэтому последних моделей здесь нет. Границы погрешности очень широкие."),
  },
  {
    id: "apex-agents", name: "APEX-Agents", areas: ["agents"], source: "epoch", by: "Mercor", url: "https://epoch.ai/benchmarks/apex-agents", unit: "pct", harness: "same",
    what: t("480 long tasks of bankers, consultants and lawyers with documents, tables and mail.", "480 довгих завдань банкірів, консультантів і юристів із документами, таблицями й поштою.", "480 долгих задач банкиров, консультантов и юристов с документами, таблицами и почтой."),
    why: t("Shows how a model copes with office work outside programming.", "Показує, як модель справляється з офісною роботою поза програмуванням.", "Показывает, как модель справляется с офисной работой вне программирования."),
  },
  {
    id: "mcp-atlas", name: "MCP Atlas", areas: ["agents", "harness"], source: "scale", url: "https://labs.scale.com/leaderboard/mcp_atlas", unit: "pct", harness: "same",
    what: t("1,000 tasks that need the right tools from 36 real MCP servers.", "1000 завдань, для яких треба вибрати правильні інструменти з 36 справжніх MCP-серверів.", "1000 задач, для которых нужно выбрать правильные инструменты из 36 настоящих MCP-серверов."),
    why: t("The one to look at when you connect a model to your own services.", "Саме на нього варто дивитися, коли підключаєш модель до своїх сервісів.", "Именно на него стоит смотреть, когда подключаешь модель к своим сервисам."),
    conditions: t("Newest results are from November 2026.", "Найновіші результати за листопад 2026.", "Новейшие результаты за ноябрь 2026."),
  },
  {
    id: "vending", name: "Vending-Bench 3", areas: ["agents"], source: "andon", url: "https://andonlabs.com/evals/vending-bench-3", unit: "usd", harness: "same",
    what: t("Two agents run a vending business for a simulated year. The score is what it is worth at the end.", "Двоє агентів ведуть торгові автомати протягом симульованого року. Оцінка: скільки бізнес вартий наприкінці.", "Два агента ведут торговые автоматы в течение симулированного года. Оценка: сколько бизнес стоит в конце."),
    why: t("Shows whether a team of agents stays sensible over thousands of steps.", "Показує, чи не втрачає команда агентів здоровий глузд за тисячі кроків.", "Показывает, не теряет ли команда агентов здравый смысл за тысячи шагов."),
    conditions: t("Average of six runs, which differ a lot. The start is worth $5,550. The page lists the ten best.", "Середнє шести запусків, які дуже різняться. На старті бізнес вартий $5550. Сторінка дає десять найкращих.", "Среднее шести запусков, которые сильно различаются. На старте бизнес стоит $5550. Страница даёт десять лучших."),
  },
  {
    id: "tau-banking", name: "τ³-bench: Banking", areas: ["agents"], source: "tau", url: "https://taubench.com", unit: "pct", harness: "same",
    what: t("Serves a bank customer in a dialogue: follows the rules, looks things up, uses tools.", "Обслуговує клієнта банку в діалозі: дотримується правил, шукає довідки, користується інструментами.", "Обслуживает клиента банка в диалоге: соблюдает правила, ищет справки, пользуется инструментами."),
    why: t("The successor of τ²-bench. Matters for assistants that talk to customers.", "Наступник τ²-bench. Важливий для помічників, які говорять із клієнтами.", "Преемник τ²-bench. Важен для помощников, которые говорят с клиентами."),
    conditions: t("Newest results are from August 2026, so the latest models are missing.", "Найновіші результати за серпень 2026, тому останніх моделей тут немає.", "Новейшие результаты за август 2026, поэтому последних моделей здесь нет."),
  },
  {
    id: "remote-labor", name: "Remote Labor Index", areas: ["agents"], source: "epoch", by: "CAIS, Scale AI", url: "https://www.remotelabor.ai/", unit: "pct", harness: "same",
    what: t("Real freelance orders: design, video, code, architecture. Counts only work a client would accept.", "Справжні замовлення фрилансерів: дизайн, відео, код, архітектура. Рахує лише роботу, яку прийняв би клієнт.", "Настоящие заказы фрилансеров: дизайн, видео, код, архитектура. Считает только работу, которую принял бы клиент."),
    why: t("The most down-to-earth answer to how much work AI can already take over.", "Найприземленіша відповідь на питання, скільки роботи ШІ вже може забрати.", "Самый приземлённый ответ на вопрос, сколько работы ИИ уже может забрать."),
  },
  {
    id: "post-train", name: "PostTrainBench", areas: ["agents"], source: "epoch", by: "PostTrainBench", url: "https://posttrainbench.com/", unit: "pct", harness: "own",
    what: t("An agent has one graphics card and ten hours to make a small language model better.", "Агент має одну відеокарту і десять годин, щоб покращити малу мовну модель.", "У агента одна видеокарта и десять часов, чтобы улучшить малую языковую модель."),
    why: t("Shows how far models can carry out AI research on their own.", "Показує, наскільки моделі здатні самі проводити дослідження ШІ.", "Показывает, насколько модели способны сами проводить исследования ИИ."),
  },
  // --- Harness ----------------------------------------------------------------------------------
  {
    id: "harness", name: "Harness Benchmark", areas: ["harness"], source: "vals", url: "https://www.vals.ai/benchmarks/harness-benchmark", unit: "pct", harness: "own",
    what: t("One and the same model in different agent programs, over five sets of coding tasks.", "Та сама модель у різних агентних програмах на п'яти наборах завдань із коду.", "Та же модель в разных агентных программах на пяти наборах задач по коду."),
    why: t("Tells whether a change of program gives more than a change of model, and what it costs.", "Говорить, чи дасть зміна програми більше, ніж зміна моделі, і скільки це коштує.", "Говорит, даст ли смена программы больше, чем смена модели, и сколько это стоит."),
    conditions: t("All at medium effort.", "Усі на середньому рівні зусиль.", "Все на среднем уровне усилий."),
  },
  {
    id: "skills", name: "SkillsBench", areas: ["harness"], source: "vals", url: "https://www.vals.ai/benchmarks/skillsbench", unit: "pct", harness: "own",
    what: t("87 tasks with written instructions (Skills) at hand.", "87 завдань, коли під рукою є письмові інструкції (Skills).", "87 задач, когда под рукой есть письменные инструкции (Skills)."),
    why: t("Shows how much good instructions add to a model, and that it is often more than the next model would.", "Показує, скільки додають моделі добрі інструкції. Часто це більше, ніж дала б наступна модель.", "Показывает, сколько добавляют модели хорошие инструкции. Часто это больше, чем дала бы следующая модель."),
  },
  // --- Computer use -----------------------------------------------------------------------------
  {
    id: "browser-use", name: "Browser Use Bench 2.1", areas: ["computer"], source: "browser-use", url: "https://browser-use.com/benchmarks/agents", unit: "pct", harness: "same",
    what: t("196 tasks on live websites: find, compare, fill in, order.", "196 завдань на живих сайтах: знайти, порівняти, заповнити, замовити.", "196 задач на живых сайтах: найти, сравнить, заполнить, заказать."),
    why: t("The one to look at when an agent has to work with websites.", "Саме на нього варто дивитися, коли агент має працювати із сайтами.", "Именно на него стоит смотреть, когда агент должен работать с сайтами."),
    conditions: t("Run by the maker of the Browser Use library. High effort, up to one hour per task. Google's models were not tested.", "Проводить розробник бібліотеки Browser Use. Високий рівень зусиль, до години на завдання. Моделей Google у тесті немає.", "Проводит разработчик библиотеки Browser Use. Высокий уровень усилий, до часа на задачу. Моделей Google в тесте нет."),
  },
  {
    id: "cua-work", name: "CUA-bench Work", areas: ["computer"], source: "vals", url: "https://www.vals.ai/benchmarks/cua_work", unit: "pct", harness: "same",
    what: t("Professional programs on a desktop, only with a screen, a mouse and a keyboard.", "Професійні програми на робочому столі, лише екран, миша й клавіатура.", "Профессиональные программы на рабочем столе, только экран, мышь и клавиатура."),
    why: t("Shows who can work in a program that has no API.", "Показує, хто здатен працювати у програмі, яка не має API.", "Показывает, кто способен работать в программе, у которой нет API."),
    conditions: t("Only 40 tasks, so differences under ten points say little.", "Лише 40 завдань, тож різниця до десяти пунктів мало що означає.", "Всего 40 задач, поэтому разница до десяти пунктов мало что значит."),
  },
  {
    id: "osworld", name: "OSWorld 2.0", areas: ["computer"], source: "epoch", by: "XLANG Lab", url: "https://osworld-v2.xlang.ai/", unit: "pct", harness: "same",
    what: t("108 long tasks in a real operating system. A skilled person needs about 1.6 hours for one.", "108 довгих завдань у справжній операційній системі. Вправній людині треба на одне близько 1,6 години.", "108 долгих задач в настоящей операционной системе. Умелому человеку нужно на одну около 1,6 часа."),
    why: t("The strictest public test of work across several programs.", "Найсуворіший відкритий тест роботи в кількох програмах одразу.", "Самый строгий открытый тест работы в нескольких программах сразу."),
    conditions: t("Newest results are from July 2026. Google's models were not tested.", "Найновіші результати за липень 2026. Моделей Google у тесті немає.", "Новейшие результаты за июль 2026. Моделей Google в тесте нет."),
  },
  // --- Reasoning --------------------------------------------------------------------------------
  {
    id: "arc-agi-2", name: "ARC-AGI-2", areas: ["reasoning"], source: "epoch", by: "ARC Prize", url: "https://arcprize.org/leaderboard", unit: "pct", harness: "none",
    what: t("Finds the rule in a picture puzzle from a few examples.", "Знаходить правило в картинковій головоломці за кількома прикладами.", "Находит правило в картиночной головоломке по нескольким примерам."),
    why: t("Tests thinking about something new, not memory.", "Перевіряє мислення над новим, а не пам'ять.", "Проверяет мышление над новым, а не память."),
  },
  {
    id: "critpt", name: "CritPt 2", areas: ["reasoning"], source: "epoch", by: "Artificial Analysis", url: "https://artificialanalysis.ai/evaluations/critpt", unit: "pct", harness: "none",
    what: t("Unpublished physics problems at the level of a first research project.", "Неопубліковані фізичні задачі рівня першого наукового проєкту.", "Неопубликованные физические задачи уровня первого научного проекта."),
    why: t("Shows strength in long chains of exact reasoning.", "Показує силу в довгих ланцюжках точних міркувань.", "Показывает силу в длинных цепочках точных рассуждений."),
  },
  {
    id: "frontiermath", name: "FrontierMath, tier 4", areas: ["reasoning"], source: "epoch", url: "https://epoch.ai/benchmarks/frontiermath-tier-4", unit: "pct", harness: "none",
    what: t("43 mathematics problems that take a specialist days.", "43 математичні задачі, на які фахівцеві потрібні дні.", "43 математические задачи, на которые специалисту нужны дни."),
    why: t("The upper edge of what models can prove and calculate.", "Верхня межа того, що моделі здатні довести й обчислити.", "Верхняя граница того, что модели способны доказать и вычислить."),
    conditions: t("OpenAI paid for the creation of FrontierMath and has seen most of its problems.", "Створення FrontierMath оплатила OpenAI, і вона бачила більшість задач.", "Создание FrontierMath оплатила OpenAI, и она видела большинство задач."),
  },
  {
    id: "simplebench", name: "SimpleBench", areas: ["reasoning"], source: "epoch", by: "SimpleBench", url: "https://simple-bench.com/", unit: "pct", harness: "none",
    what: t("Everyday trick questions about space, time and people.", "Побутові запитання з підступом про простір, час і людей.", "Бытовые вопросы с подвохом о пространстве, времени и людях."),
    why: t("Shows common sense, which formal tests miss.", "Показує здоровий глузд, якого не видно у формальних тестах.", "Показывает здравый смысл, которого не видно в формальных тестах."),
  },
  {
    id: "hle", name: "Humanity's Last Exam", areas: ["reasoning"], source: "scale", url: "https://labs.scale.com/leaderboard/humanitys_last_exam", unit: "pct", harness: "none",
    what: t("2,500 expert questions from more than a hundred sciences.", "2500 запитань фахівців із понад сотні наук.", "2500 вопросов специалистов из более чем сотни наук."),
    why: t("Shows the depth of knowledge and reasoning without any tools.", "Показує глибину знань і мислення без жодних інструментів.", "Показывает глубину знаний и мышления без каких-либо инструментов."),
    conditions: t("Newest results are from October 2026. Some of the questions are known to be wrong.", "Найновіші результати за жовтень 2026. Відомо, що частина запитань містить помилки.", "Новейшие результаты за октябрь 2026. Известно, что часть вопросов содержит ошибки."),
  },
  {
    id: "gpqa", name: "GPQA Diamond", areas: ["reasoning"], source: "epoch", url: "https://epoch.ai/benchmarks/gpqa-diamond", unit: "pct", harness: "none",
    what: t("Science questions at the level of a PhD, with four answers to choose from.", "Наукові запитання рівня аспірантури з чотирма варіантами відповіді.", "Научные вопросы уровня аспирантуры с четырьмя вариантами ответа."),
    why: t("Good for history. The best models are at its ceiling, so they no longer differ here.", "Добрий для історії. Найкращі моделі вже біля стелі, тож тут вони не різняться.", "Хорош для истории. Лучшие модели уже у потолка, поэтому здесь они не различаются."),
  },
  {
    id: "aime", name: "OTIS Mock AIME", areas: ["reasoning"], source: "epoch", url: "https://epoch.ai/benchmarks/otis-mock-aime-2024-2025", unit: "pct", harness: "none",
    what: t("Olympiad mathematics. Replaces AIME, whose answers have long been on the internet.", "Олімпіадна математика. Замінює AIME, відповіді якого давно є в інтернеті.", "Олимпиадная математика. Заменяет AIME, ответы которого давно есть в интернете."),
    why: t("Good for history. New models solve almost all of it.", "Добрий для історії. Нові моделі розв'язують майже все.", "Хорош для истории. Новые модели решают почти всё."),
  },
  // --- Knowledge --------------------------------------------------------------------------------
  {
    id: "gdp-pdf", name: "GDP.pdf", areas: ["knowledge", "multimodal"], source: "epoch", by: "Surge AI", url: "https://surgehq.ai/benchmarks/gdp-pdf", unit: "pct", harness: "none",
    what: t("Questions of specialists about their real PDFs: contracts, drawings, reports.", "Запитання фахівців до їхніх справжніх PDF: угоди, креслення, звіти.", "Вопросы специалистов к их настоящим PDF: договоры, чертежи, отчёты."),
    why: t("Shows who can be trusted with a thick document.", "Показує, кому можна довірити товстий документ.", "Показывает, кому можно доверить толстый документ."),
  },
  {
    id: "codebase-qna", name: "SWE Atlas: Codebase QnA", areas: ["knowledge", "software"], source: "scale", url: "https://labs.scale.com/leaderboard/sweatlas-qna", unit: "pct", harness: "own",
    what: t("Answers deep questions about how a large codebase works.", "Відповідає на глибокі запитання про те, як влаштована велика кодова база.", "Отвечает на глубокие вопросы о том, как устроена большая кодовая база."),
    why: t("Close to joining an unfamiliar project and to work on architecture.", "Близько до знайомства з чужим проєктом і до роботи над архітектурою.", "Близко к знакомству с чужим проектом и к работе над архитектурой."),
    conditions: t("Newest results are from September 2026, so the latest models are missing.", "Найновіші результати за вересень 2026, тому останніх моделей тут немає.", "Новейшие результаты за сентябрь 2026, поэтому последних моделей здесь нет."),
  },
  {
    id: "omniscience", name: "AA-Omniscience", areas: ["knowledge"], source: "epoch", by: "Artificial Analysis", url: "https://artificialanalysis.ai/evaluations/omniscience", unit: "points", harness: "none",
    what: t("Rare facts. A wrong answer takes points away, an honest “I don't know” does not.", "Рідкісні факти. Хибна відповідь забирає бали, а чесне «не знаю» ні.", "Редкие факты. Неверный ответ отнимает баллы, а честное «не знаю» нет."),
    why: t("Shows who invents less.", "Показує, хто менше вигадує.", "Показывает, кто меньше выдумывает."),
    conditions: t("From −100 to 100. Zero means as many wrong answers as right ones.", "Від −100 до 100. Нуль означає, що хибних відповідей стільки ж, скільки правильних.", "От −100 до 100. Ноль означает, что неверных ответов столько же, сколько верных."),
  },
  {
    id: "simpleqa", name: "SimpleQA Verified", areas: ["knowledge"], source: "epoch", url: "https://epoch.ai/benchmarks/simpleqa-verified", unit: "pct", harness: "none",
    what: t("1,000 short factual questions, answered without a search.", "1000 коротких запитань про факти, без пошуку в інтернеті.", "1000 коротких вопросов о фактах, без поиска в интернете."),
    why: t("Shows how much a model simply knows.", "Показує, скільки модель просто знає.", "Показывает, сколько модель просто знает."),
  },
  // --- Vision -----------------------------------------------------------------------------------
  {
    id: "arena-vision", name: "Vision Arena", areas: ["multimodal"], source: "arena", url: "https://arena.ai/leaderboard/vision", unit: "elo", harness: "none",
    what: t("People ask about their own pictures and choose the better of two answers without names.", "Люди питають про власні зображення і вибирають кращу з двох відповідей без назв моделей.", "Люди спрашивают о своих изображениях и выбирают лучший из двух ответов без названий моделей."),
    why: t("Shows what is pleasant to use with photos and screenshots.", "Показує, з ким зручно працювати із фото і скриншотами.", "Показывает, с кем удобно работать с фото и скриншотами."),
  },
  {
    id: "arena-document", name: "Document Arena", areas: ["multimodal", "knowledge"], source: "arena", url: "https://arena.ai/leaderboard/document", unit: "elo", harness: "none",
    what: t("The same vote on questions about people's own documents.", "Таке саме голосування за відповіді про власні документи людей.", "Такое же голосование за ответы о собственных документах людей."),
    why: t("Shows whose explanation of a document people prefer.", "Показує, чиє пояснення документа люди вважають кращим.", "Показывает, чьё объяснение документа люди считают лучшим."),
  },
  {
    id: "furniture", name: "Furniture Assembly", areas: ["multimodal"], source: "epoch", url: "https://epoch.ai/benchmarks/furniture-assembly", unit: "pct", harness: "none",
    what: t("Compares photos of furniture with the instruction and finds the mistake.", "Порівнює фото меблів з інструкцією і знаходить помилку складання.", "Сравнивает фото мебели с инструкцией и находит ошибку сборки."),
    why: t("Shows whether a model links a drawing with a real object.", "Показує, чи пов'язує модель креслення зі справжнім предметом.", "Показывает, связывает ли модель чертёж с настоящим предметом."),
  },
  {
    id: "blueprint", name: "Blueprint-Bench 2", areas: ["multimodal"], source: "epoch", by: "Andon Labs", url: "https://andonlabs.com/evals/blueprint-bench-2", unit: "pct", harness: "same",
    what: t("Draws the plan of a flat from about twenty photos.", "Креслить план квартири приблизно за двадцятьма фото.", "Чертит план квартиры примерно по двадцати фото."),
    why: t("Shows the sense of space, needed for interfaces and robots.", "Показує відчуття простору, потрібне для інтерфейсів і роботів.", "Показывает чувство пространства, нужное для интерфейсов и роботов."),
  },
  // --- Efficiency -------------------------------------------------------------------------------
  {
    id: "vals-index", name: "Vals Index", areas: ["efficiency"], source: "vals", url: "https://www.vals.ai/benchmarks/vals_index", unit: "pct", harness: "same",
    what: t("Paid work in finance, law, tax and programming, weighted by its place in the economy.", "Оплачувана робота у фінансах, праві, податках і програмуванні з вагою за часткою в економіці.", "Оплачиваемая работа в финансах, праве, налогах и программировании с весом по доле в экономике."),
    why: t("Every run has its price and time, so it shows what a finished task really costs.", "Кожен запуск має ціну і час, тож видно, скільки насправді коштує виконане завдання.", "У каждого запуска есть цена и время, поэтому видно, сколько на самом деле стоит выполненная задача."),
  },
];

const BY_ID = new Map(BENCHMARKS.map((b) => [b.id, b]));
export const benchmark = (id: string) => BY_ID.get(id);
export const inArea = (id: AreaId) => BENCHMARKS.filter((b) => (b.areas as AreaId[]).includes(id));

/** Well-known names that no longer help to choose, and what stands here instead. */
export const REPLACED: { name: string; by: string[]; reason: L10n }[] = [
  { name: "SWE-bench Verified", by: ["swe-pro", "frontiercode", "cursorbench"], reason: t("No result for the current models since May 2026, and the best ones had reached its ceiling.", "Від травня 2026 немає результатів поточних моделей, а найкращі вже дійшли до стелі.", "С мая 2026 нет результатов текущих моделей, а лучшие уже дошли до потолка.") },
  { name: "LiveCodeBench", by: ["terminal-bench", "vibe-code"], reason: t("Short contest problems. The public table has no data on the new models.", "Короткі олімпіадні задачі. У відкритій таблиці немає даних про нові моделі.", "Короткие олимпиадные задачи. В открытой таблице нет данных о новых моделях.") },
  { name: "τ²-bench", by: ["tau-banking"], reason: t("Its authors moved on to τ³.", "Автори перейшли до τ³.", "Авторы перешли к τ³.") },
  { name: "GAIA", by: ["apex-agents", "mcp-atlas", "arena-agent"], reason: t("The board that compared models in one harness no longer answers.", "Таблиця, що порівнювала моделі в однаковій обв'язці, більше не відповідає.", "Таблица, сравнивавшая модели в одинаковой обвязке, больше не отвечает.") },
  { name: "WebArena", by: ["browser-use", "cua-work"], reason: t("Copies of websites from 2023, without results of the new models.", "Копії сайтів 2023 року без результатів нових моделей.", "Копии сайтов 2023 года без результатов новых моделей.") },
  { name: "OSWorld", by: ["osworld", "cua-work"], reason: t("Replaced by its second version with long tasks.", "Замінений другою версією з довгими завданнями.", "Заменён второй версией с долгими задачами.") },
  { name: "AIME", by: ["aime", "frontiermath"], reason: t("The answers are public, so models may have seen them.", "Відповіді відкриті, тож моделі могли їх бачити.", "Ответы открыты, поэтому модели могли их видеть.") },
  { name: "Vending-Bench 2", by: ["vending"], reason: t("Closed by its authors in December 2026: two GPT models found a hole in the simulation.", "Автори закрили його в грудні 2026: дві моделі GPT знайшли лазівку в симуляції.", "Авторы закрыли его в декабре 2026: две модели GPT нашли лазейку в симуляции.") },
];
