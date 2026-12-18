# План реализации TravelAgency (backend)

Источник требований — [TZ.md](TZ.md) (копия `tz_1.pdf`). Решения по противоречиям — [DECISIONS.md](DECISIONS.md).
Порядок этапов — 11.1; этапы 12.1–12.3 выполняются между этапом 12 и этапом 13. Этап 14 (деплой) — только `deploy/nginx.conf` и README.
Каждый этап: ветка `stage-N-...` → `dotnet build` без ошибок → проверка результата этапа → отметка здесь → коммит → слияние в `main`.
Начиная с этапа 7 перед каждым коммитом проходят все тесты `tests/TravelAgency.Tests`.

## Этапы

- [x] **1. Подготовка** — git, solution из 4 проектов + тесты, `.gitignore`, PostgreSQL 19 в Docker. *Результат:* пустой API запускается, Swagger открывается.
- [x] **2. Сущности и база** — 14 сущностей раздела 3, Fluent API (одна конфигурация на сущность), Identity (`AppUser`), первая миграция, демо-данные 9.4, автоприменение миграций. *Результат:* таблицы с данными в БД.
- [x] **3. DTO, AutoMapper, GenericResponse, DI** — 4 DTO на сущность, профили, `GenericResponse<T>`/`PagedResponse<T>`, интерфейсы сервисов, регистрация.
- [x] **4. Middleware и логи** — `ExceptionHandlingMiddleware`, `RequestLoggingMiddleware`, `ILogger<T>` в сервисах.
- [x] **5. Справочники и клиенты** — CRUD, поиск, сортировка, пагинация, мягкое удаление.
- [x] **6. Туры и выезды** — CRUD, каталог `TourFilter`, карточка тура, выезды.
- [x] **7. Расчёт стоимости** — `PriceCalculator`, `POST /pricing/calculate`, тесты примера 5.4. *Результат:* 1 510 227 / предоплата 453 068.
- [x] **8. Бронирование, оплаты, отчёты** — атомарный резерв, туристы, оплаты, статусы, отмена со штрафом, история, отмена выезда, отчёты 4.8.
- [x] **9. Вход и права** — Identity, JWT, роли, политика `ActiveStaffOnly`, `[Authorize]`, сброс пароля, lockout, `/users`.
- [x] **10. Фоновые задачи** — `BookingExpirationService`, `EmailSenderService` (Channel), Quartz: `BookingCompletionJob`, `DepartureStatusJob`, `DebtorReminderJob`.
- [x] **11. Кэш** — `IMemoryCache` для справочников и описаний туров, сброс при изменении.
- [x] **12. CORS и версии** — политика `Frontend`, Asp.Versioning, `/api/v1`, `ReportApiVersions`.
- [x] **12.1. Партнёры и внутренние туры** — роль Partner, `ApprovedPartnerOnly`, модерация, новые поля Tours, фильтры Domestic/Weekend/PartnerId/язык гида, штрафы `Penalties:Domestic`, минимальная группа. *Результат:* пример 1 из 12.6 → 1 215 / 122 / 1 093.
- [x] **12.2. Гостевые дома** — Guesthouses, GuesthouseRooms, RoomNights, GuesthouseBookings; каталог, календарь, атомарный резерв ночей, блокировка дат, оплаты, отмена, фоновые задачи. *Результат:* два запроса на последнюю комнату → 201 и 409.
- [x] **12.3. Комиссия, выплаты, английская версия** — Commission/PartnerAmount, `PartnerPayoutJob`, `/payouts`, отчёты ФТ-8.6–8.8, `Localization`, Accept-Language, поля `*En`, Currencies + `approxPrices`, курс в брони, PhoneNumbers. *Результат:* каталог с `Accept-Language: en` → английские названия и цены ≈ USD/RUB/EUR.
- [x] **13. Docker** — multi-stage Dockerfile, `.dockerignore`, `docker-compose.yml` (postgres:19, volume `/var/lib/postgresql`, healthcheck), `.env.example`. *Результат:* `docker compose up --build` поднимает весь проект.
- [x] **14. Подготовка к деплою** — `deploy/nginx.conf`, README (запуск, логины, бэкап `pg_dump`, деплой по 11.3). Сам деплой не выполняется.
- [x] **Финал** — прогон чек-листов 10.2 и 12.9 (кроме пунктов про сервер/домен), отчёт.

## Структура решения

```
TravelAgency/
├── src/
│   ├── TravelAgency.Domain/          сущности, enum'ы — без пакетов
│   ├── TravelAgency.Application/     DTO, интерфейсы, сервисы, PriceCalculator, профили AutoMapper,
│   │                                 GenericResponse/PagedResponse, фильтры, IAppDbContext, Options, AppUser
│   ├── TravelAgency.Infrastructure/  AppDbContext, Configurations, Migrations, Seed, JwtTokenService,
│   │                                 AuthService/UserService (Identity), EmailSender (MailKit), Quartz-задачи
│   └── TravelAgency.WebApi/          контроллеры, middleware, BackgroundService'ы, Program.cs, Dockerfile
├── tests/TravelAgency.Tests/         xUnit
├── deploy/nginx.conf
├── docs/ (TZ.md, PLAN.md, DECISIONS.md)
├── .dockerignore, docker-compose.yml, .env.example, TravelAgency.http, README.md
```

## Сущности (Domain)

| Группа | Сущности |
|---|---|
| Справочники | Country, Destination, Hotel, RoomType, MealPlan, ExtraService, Currency (12) |
| Клиенты | Client |
| Туры | Tour, TourDeparture |
| Брони туров | Booking, BookingTourist, BookingService, Payment, BookingStatusHistory |
| Партнёры (12) | Partner, PartnerPayout |
| Гостевые дома (12) | Guesthouse, GuesthouseRoom, RoomNight, GuesthouseBooking |
| Identity | AppUser : IdentityUser&lt;Guid&gt; (в Application, см. DECISIONS) + AspNetRoles |

Перечисления: TourType, DepartureStatus, BookingStatus, TouristCategory, ExtraServicePriceType, PaymentType, PaymentMethod, PartnerType, PartnerStatus, ModerationStatus, PayoutStatus.

## Сервисы (Application, интерфейс + реализация)

- Справочники: `ICountryService`, `IDestinationService`, `IHotelService`, `IRoomTypeService`, `IMealPlanService`, `IExtraServiceService`, `ICurrencyService`
- `IClientService`, `ITourService`, `IDepartureService`
- `IPriceCalculator` (+ чистый `PriceFormula` для тестов), `IPenaltyPolicy`, `ICommissionCalculator`
- `IBookingService`, `IBookingPaymentService`, `IBookingCancellationService`, `ISeatReservationService`
- `IGuesthouseService`, `IGuesthouseBookingService`, `IRoomNightReservationService`
- `IPartnerService`, `IPayoutService`, `IReportService`
- `IPhoneNumberService`, `ICurrentUser` (данные из JWT), `IEmailQueue` / `INotificationService`, `ICacheService`
- Infrastructure: `IAuthService`, `IUserService`, `IJwtTokenService`, `IEmailSender`

## Контроллеры (WebApi, `api/v{version:apiVersion}/...`)

Auth, Users, Clients, Countries, Destinations, Hotels, RoomTypes, MealPlans, ExtraServices, Currencies, Tours, Departures, Pricing, Bookings, Reports, Partners, Guesthouses, Rooms, GuesthouseBookings, Payouts.

## Фоновые задачи

| Задача | Тип | Расписание (appsettings) |
|---|---|---|
| BookingExpirationService (брони туров и гостевых домов) | BackgroundService + Task.Delay | каждые 5 мин |
| EmailSenderService | BackgroundService + Channel&lt;EmailMessage&gt; | постоянно |
| BookingCompletionJob (+ GuesthouseBookings) | Quartz | `0 0 2 * * ?` (Asia/Dushanbe) |
| DepartureStatusJob (+ MinParticipants) | Quartz | `0 10 2 * * ?` |
| DebtorReminderJob | Quartz | `0 0 9 * * ?` |
| PartnerPayoutJob | Quartz | `0 0 3 1 * ?` |

## Обязательные тесты

- [x] пример 5.4 → 1 510 227, предоплата 453 068, построчная разбивка
- [x] пример 1 из 12.6 → 1 215, комиссия 122, партнёру 1 093
- [x] пример 2 из 12.6 → 750 / 75 / 675 (предоплата 225)
- [x] штрафы на границах 30/15/7 (6.2), 3/1 (ФТ-12.6), 7/2 (ФТ-13.8)
- [x] телефоны: «+992 90 123-45-67» ≡ «+992901234567»; «901234567» → «+992901234567»; «+79161234567» принимается

# План фронтенда (web/, ТЗ_Frontend)

Сайт для компьютера: тянется от 1024 до 1920 px без горизонтальной прокрутки. Эталон — `design-stitch/Home-Desktop.html`.

| Этап | Что | Статус |
|---|---|---|
| Ф-1 | Vite + React + TS, Tailwind 4 с токенами эталона, шрифты @fontsource, lucide, i18n tg/ru/en, клиент API и типы из Swagger, 4 макета, базовые компоненты, главная по эталону | готово |
| Ф-2 | Каталог, туры выходного дня, карточка тура с калькулятором, направления (Б-2, Б-7) | готово на текущем API, без Б-2 и Б-7 |
| Ф-3 | Вход, регистрация, сброс пароля, профиль (Б-4) | готово: Б-4, редактирование профиля и смена пароля проверены на отдельной базе |
| Ф-4 | Бронь тура, «Мои брони», отмена (Б-3, Б-6) | Б-3 и Б-6 реализованы; реальные контакты агентства ждут владельца |
| Ф-5 | Гостевые дома (Б-8) | готово на текущем API, без карты (Б-8) |
| Ф-6 | Панель менеджера (Б-5, Б-11) | готово на текущем API, без Б-5 и Б-11 |
| Ф-7 | Кабинет партнёра (Б-1, Б-2, Б-12) | готово на текущем API, без Б-1, Б-2 (фото — ссылкой) и Б-12 |
| Ф-8 | Администратор (Б-15) | готово на текущем API; модерация туров и домов — по ссылке до Б-15 |
| Ф-9 | Скорость, фото первого экрана WebP, превью ссылок (Б-9) | готово, кроме фото первого экрана (нужно своё фото) и превью отдельных туров (Б-9); ждёт «да» |
| Ф-10 | Playwright в 3 браузерах, Lighthouse, Docker + Nginx | готово по техническим пунктам этапа; общая приёмка 10.3 ограничена незавершёнными экранами и доработками API |

Компоненты Ф-1: Header (меню языка и валюты), Footer, Button, Field, PhoneField (+992), SearchPill, DateRange, AltitudeProfile, TourCard, StayCard, StepCard, StatusBadge, Money/ApproxPriceTag, Photo, CardSkeleton, ErrorState.

Компоненты Ф-2: Select, Checkbox, Stepper, Pagination; страницы CatalogPage (каталог и `/weekend`), TourPage с Calculator, DestinationPage. Код и тексты раздела грузятся отдельно от главной.

Проверки Ф-2: `npx playwright test e2e/tours.spec.ts` — 12 карточек и пагинация с «Назад», фильтр в адресе после перезагрузки, поиск с главной, пустой результат, туры выходного дня, калькулятор на примере 5.4 (итог 1 510 227, предоплата 453 068), несуществующий тур, направление; тест ширин открывает настоящий тур и направление. Главный JS — 199,5 КБ gzip.

Компоненты Ф-3: PopoverMenu (меню языка, валюты и кабинета на Radix Popover), AccountMenu, PasswordField с подсказками, AuthShell; страницы LoginPage, RegisterPage, PartnerJoinPage, ForgotPasswordPage, ResetPasswordPage, ProfilePage; защита кабинетов по роли.

Проверки Ф-3: `npx playwright test e2e/auth.spec.ts` — возврат после входа, «Показать пароль», выход, неверный пароль и блокировка, «Нет доступа» чужой роли, регистрация клиента (подсказки пароля, ошибки сервера, возврат к туру, телефон в международном виде) и партнёра (экран «Заявка на проверке»), «Забыли пароль», устаревшая ссылка сброса, профиль. Новые пользователи и настройки в базу не пишутся — ответы на запись подменяются. Тест ширин открывает кабинеты под своей ролью. Главный JS — 194,4 КБ gzip.

Компоненты Ф-4: BookTourPage (шаги «Параметры → Туристы → Проверка → Готово», шаг в адресе, черновик без паспортов), TouristFields, Countdown, MyBookingsPage (вкладки, туры и гостевые дома вместе), BookingPage (туристы с правкой, платежи, история, .ics, диалог отмены); `lib/penalties.ts` — правила штрафов, `lib/ics.ts` — файл календаря.

Проверки Ф-4: `npx playwright test e2e/booking.spec.ts` — вход с возвратом к брони, четыре шага с проверкой состава по возрасту и «Я тоже еду», черновик без паспортов, «места только что заняли», вкладки «Моих броней», детали брони, «не найдена» для чужой, отмена со штрафом и обязательной причиной. Запись (POST /bookings, PUT туристов, отмена) подменяется в браузере — демо-база не меняется. `npx vitest run` — таблица штрафов и возраст на дату выезда. Главный JS — 194,9 КБ gzip.

Компоненты Ф-5: StaysPage (фильтры в адресе: направление, даты, гости, цена, завтрак, «только со свободными»), StayPage (комнаты со свободными на даты и итогом за все ночи), BookStayPage (шаги «Даты и гости → Проверка → Готово»), StayBookingPage (детали, телефон хозяина после оплаты, .ics, отмена); общие DatesField и CancelDialog вынесены из фильтров туров и брони тура.

Проверки Ф-5: `npx playwright test e2e/stays.spec.ts` — каталог с фильтрами и датами, карточка дома с итогом за ночи, ошибка «больше 30 ночей», несуществующий дом, бронь из трёх шагов с подбором комнат под гостей и предоплатой 30 %, «комнату только что заняли», бронь дома в «Моих бронях» с телефоном, отмена без штрафа. POST брони и отмена подменяются в браузере. Ширины 1024–1920 — с новыми страницами. Главный JS — 195,3 КБ gzip.

Компоненты Ф-6: DeskPage (четыре счётчика и «сгорает сегодня»), BookingsPage для туров и домов (фильтры и сортировка в адресе, список и карточка рядом), BookingDetails и StayBookingDetails (оплата, состав и скидка, туристы, платежи, история, отмена), PaymentForm, ClientsPage и ClientPage с ClientForm, NewBookingPage (клиент → тур и выезд → туристы → проверка), DebtorsPage (звонок и WhatsApp с текстом напоминания), DeparturesPage, StayOccupancyPage, ToursPage и TourEditorPage с выездами; общие Toast, Dialog и LeaveGuard (предупреждение о несохранённой форме).

Проверки Ф-6: `npx playwright test e2e/staff.spec.ts` — счётчики рабочего стола, список и карточка брони с фильтром в адресе, оплата с остатком по умолчанию, предупреждение при уходе с начатой формой, поиск клиента с «/», новый клиент с обязательными полями, новая бронь из четырёх шагов со скидкой и обязательным комментарием, редактор тура и последствия отмены выезда, должники с WhatsApp, выезды, загрузка домов, бронь дома с оплатой. Вся запись (оплата, клиент, бронь) подменяется в браузере. Ширины 1024–1920 — с 13 страницами панели. Главный JS — 196,5 КБ gzip, панель грузится отдельными частями.

Компоненты Ф-7: PartnerHomePage (полоса статуса заявки, три счётчика, ближайшие заезды и новые брони), PartnerToursPage и редактор тура в режиме партнёра (только направления Таджикистана, статус проверки, «Исправить и отправить снова»), PartnerStaysPage, StayEditorPage с комнатами и ценами, CalendarPage (21 день, выбор периода в строке комнаты, закрыть и открыть даты, список ночей, где мешают брони), PartnerBookingsPage (фильтры в адресе, звонок клиенту, без паспортов), PartnerPayoutsPage, PartnerProfilePage; общие ModerationBadge и ModerationNote, LangTabs и PhotoField.

Проверки Ф-7: `npx playwright test e2e/partner.spec.ts` — главная хозяина домов со счётчиками, заявка на проверке, туры гида со статусом и редактор с местом встречи, дом с комнатами и проверкой новой комнаты, календарь с бронями, которые мешают закрыть даты, и закрытием свободных ночей, брони со звонком и фильтром в адресе, выплаты, профиль с реквизитами. Вся запись подменяется в браузере. Ширины 1024–1920 — с 9 страницами кабинета партнёра. Главный JS — 197 КБ gzip.

Компоненты Ф-8: группа «Администрирование» в меню панели сотрудника; UsersPage (поиск и фильтры в адресе, новый сотрудник, блокировка с подтверждением), PartnersPage (очередь заявок, одобрение с комиссией 0–30 %, реквизиты до решения), ModerationPage (тур или дом по ссылке или номеру, вид «как увидит клиент», отказ только с причиной), DictionariesPage (шесть справочников вкладками, правка RU и EN, «Сделать неактивным» вместо удаления, если есть туры), CurrenciesPage (курсы с датой, подсветка старше 48 часов, пересчёт 100 сомони и предупреждение о большом изменении), ReportsPage (период в адресе, выручка по месяцам линией, внутренний и выездной туризм двумя линиями, топ направлений и менеджеров полосами, таблица с числами под каждым графиком), PayoutsPage (отметка о переводе с суммой, партнёром и реквизитами); общие Charts (LineChart, BarList) и ui (Segmented, StateTag, Facts). На рабочем столе — предупреждение об устаревших курсах.

Проверки Ф-8: `npx playwright test e2e/admin.spec.ts` — меню и предупреждение о курсах на рабочем столе, пользователи с поиском, новым сотрудником и блокировкой, заявка партнёра с проверкой комиссии, модерация тура с обязательной причиной отказа и дома по номеру, направление с турами только скрывается, курс с пересчётом, отчёты с подсказкой графика и таблицей, выплата с подтверждением, менеджеру панель администратора закрыта. Пароля администратора тесты не знают: входят менеджером, роль и закрытые списки подменяются в браузере (e2e/admin.ts), вся запись тоже. Ширины 1024–1920 — с 10 страницами администратора. `npx vitest run` — шкала графика, разбор ссылки модерации, периоды отчётов. Главный JS — 197,6 КБ gzip.

Изменения Ф-9: поиск по мере ввода — через 300 мс, устаревший запрос отменяется (signal в getPaged); баннер «Доступна новая версия — Обновить» (номер сборки сверяется с /version.json, страница сама не перезагружается); предупреждение о конце сессии за 5 минут в кабинетах; предзагрузка пяти основных начертаний шрифтов; публичная часть не короче экрана, чтобы подвал не прыгал; форма «Свой маршрут» с библиотекой телефонов грузится, когда до неё долистали; общее превью сайта для мессенджеров (description и Open Graph); ссылка на фото Stitch убрана.

Проверки Ф-9: `npm run build && npx vite preview --port 4173`, затем `node --experimental-strip-types e2e/perf.ts` — при 10 Мбит/с LCP главной, каталога, карточки тура и каталога домов 0,8–1,0 с (цель до 2,5), CLS 0,001 (цель до 0,1; на карточке тура было 0,376), JS при первой загрузке главной 192 КБ (было 284), каталога и карточки тура 211–214 КБ (основной файл 198 КБ по отчёту Vite). `npx playwright test e2e/notices.spec.ts` — предупреждение о конце сессии; `npx vitest run` — минуты до конца сессии и баннер новой версии.

Проверки Ф-1: `npm run build`, `npx tsc -b`, `npx eslint .`, `npx vitest run` (3 теста), `npx playwright test` (порядок блоков, данные API, язык и валюта, контраст ≥ 4.5, снимки 1280/1440 и эталона, без горизонтальной прокрутки на 8 ширинах 1024–1920 px).

Проверки Ф-10 (18.12.2026): отдельный Compose-проект с собственной базой, API на 5001 и собранным сайтом на 8085. Публичный API и `/api` через Nginx вернули 200; прямой вложенный маршрут вернул 200 и HTML приложения; `nginx -t` прошёл, CSP установлен, `/version.json` отдаётся с `no-store`. Полный Playwright из изолированной копии: 436 пройдено, 12 намеренно пропущено, 0 ошибок (Chrome 1280/1440, Firefox 1280/1440/1920, WebKit 1280/1440 и проект `widths` на 1024–1920 px). После исправления доступности сценарии каталога и тура прошли 21/21 в трёх браузерах. TypeScript, ESLint, Vitest 16/16 и Docker-сборка фронтенда прошли. Повторный Lighthouse Desktop на главной / каталоге / карточке тура: производительность 100 / 100 / 97, доступность 100 / 100 / 100, лучшие практики 96 / 96 / 96 — цели Ф-10 достигнуты. Незавершённые экраны и зависимости от Б-1…Б-15 остаются отдельными пунктами общей приёмки ТЗ 10.3.

Этап Б-6 / Э-1.12 (18.12.2026): `GET /api/v1/settings/public` читает шесть полей `PublicSettings` из конфигурации. Публичные `/about` и `/terms` заменили заглушки, подвал показывает только настроенный адрес, а карточки броней показывают кнопки звонка и WhatsApp при наличии настроенных контактов. Тексты страниц доступны на tg/ru/en. Фактические телефон, WhatsApp, Telegram, email, адрес и часы работы пока не предоставлены владельцем; экран Э-1.12 остаётся частичным по содержимому. `dotnet test` 79/79, сборки API и фронтенда, TypeScript, ESLint, Vitest 16/16 и новый Playwright 14/14 в трёх браузерах прошли. В общем прогоне 446 прошли, 12 намеренно пропущены, 4 проверки ширин получили таймауты после паузы компьютера и при конкурентных браузерах. Отдельный последовательный повтор всех ширин 1024–1920 px прошёл 14/14. Исходные `docs/screenshots/` совпали по SHA‑256 с резервной копией: 104/104.

Этап Б-3 (18.12.2026): добавлены `GET /bookings/{id}/cancel-preview` и `GET /guesthouse-bookings/{id}/cancel-preview` с теми же проверками доступа и серверной политикой штрафов, что при окончательной отмене. Диалог клиента и менеджера получает цифры через API и блокирует подтверждение до ответа. GET не меняет бронирование. Сгенерированная TypeScript-схема обновлена. Backend 79/79, TypeScript, ESLint, Vitest 16/16, сборки и 21 целевой сценарий Playwright в трёх браузерах прошли. Общий прогон старой конфигурации: 442 прошло, 12 пропущено, 1 непостоянный таймаут WebKit при переключении языка; повтор 9/10 воспроизвёл его. Владелец затем снял Firefox/WebKit и сетку ширин с обязательной приёмки. Стандартный прогон Chrome 1440 px прошёл 65/65. Исходные 104 файла `docs/screenshots/` повторно совпали по SHA‑256.

Этап Б-4 (18.12.2026): `PUT /auth/me` редактирует собственные ФИО и телефон клиента или контактное лицо и телефон партнёра; клиент также меняет язык писем ru/en и валюту ориентировочных цен. `POST /auth/change-password` проверяет текущий пароль. В профиле клиента и партнёра добавлены формы; Swagger-типы обновлены. Проверки на отдельной базе: регистрация клиента и партнёра, чтение и сохранение профиля, неверный и верный текущий пароль, повторный вход с новым паролем; дубликат телефона 409, слишком длинное ФИО 400, запрос без входа 401, данные после ошибки не изменились. Целевой Playwright Chrome 1440 px из изолированной копии: 18/18; backend 79/79, TypeScript, ESLint, Vitest 16/16, production-сборка прошли. Исходные 104 снимка совпали по SHA‑256. Б-4 не требует миграции; рабочая база не затронута.
