# TravelAgency — backend туристического агентства

REST API на ASP.NET Core (.NET 10) и PostgreSQL 19: каталог зарубежных туров и туров выходного дня по Таджикистану,
расчёт стоимости, бронирование и оплаты, маркетплейс гостевых домов, кабинет партнёра с комиссией и выплатами,
отчёты, английская версия с ориентировочными ценами в USD/RUB/EUR.

Требования — [docs/TZ.md](docs/TZ.md), план и статус этапов — [docs/PLAN.md](docs/PLAN.md),
решения по неоднозначностям ТЗ — [docs/DECISIONS.md](docs/DECISIONS.md).

## Быстрый старт (Docker)

Нужен только Docker (Docker Desktop на Windows/macOS или Docker Engine + Compose на Linux).

```bash
git clone <репозиторий> TravelAgency
cd TravelAgency
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# откройте .env и задайте DB_PASSWORD, JWT_KEY (не короче 32 символов) и ADMIN_PASSWORD
docker compose up --build
```

Первый запуск собирает образ (несколько минут), создаёт базу, применяет миграции и загружает демо-данные.
После строки `Now listening on: http://[::]:8080` в логе контейнера `api` откройте:

| Что | Адрес |
|---|---|
| Swagger | http://localhost:5000/swagger |
| API | http://localhost:5000/api/v1/... |
| Сайт | http://localhost |
| Письма (smtp4dev) | http://localhost:3000 |

В Swagger: `POST /api/v1/auth/login` → скопируйте `data.token` → кнопка **Authorize** → вставьте токен.

Остановить — `Ctrl+C` или `docker compose down`. Данные базы хранятся в volume `pgdata` и переживают
`docker compose down` / `restart`. Удалить и начать с чистой базы — `docker compose down -v`.

## Учётные записи демо-данных

Пароль администратора — `ADMIN_PASSWORD` из `.env`. У остальных демо-пользователей пароль `Demo12345`
(`Seed:DemoPassword`).

| Роль | Email | Что можно посмотреть |
|---|---|---|
| Admin | admin@travelagency.tj | справочники, курсы валют, модерация, выплаты, все отчёты, пользователи |
| Manager | manager@travelagency.tj | клиенты, брони, оплаты, отмены, отчёты 4.8, загрузка гостевых домов |
| Client | client@travelagency.tj | свои брони туров и гостевых домов, `PUT /auth/me/preferences` |
| Partner (гид) | partner@travelagency.tj | свои туры выходного дня, брони, выплаты |
| Partner (гид) | guide2@travelagency.tj | |
| Partner (турфирма) | operator@travelagency.tj | джип-туры по Памиру |
| Partner (гостевые дома) | gh1@travelagency.tj, gh2@travelagency.tj | дома, комнаты, календарь, выплаты |
| Partner (Pending) | gh3@travelagency.tj | анкета на модерации: публикация запрещена (403) |

Демо-набор: 5 зарубежных стран и Таджикистан, 18 направлений, 15 отелей, 30 туров (из них 10 выходного дня),
90 выездов, 30 клиентов, 50 броней туров, 8 гостевых домов с 20 типами комнат, 30 броней гостевых домов,
6 партнёров, 2 выплаты (Pending и Paid), 4 валюты. Туры ОАЭ заведены в USD, остальные — в сомони.

## Настройки

Все параметры — в `src/TravelAgency.WebApi/appsettings.json` (секции читаются через `IOptions`).
Секреты в репозиторий не попадают: в Docker они приходят из `.env`, при локальном запуске — из user-secrets.

| Переменная `.env` | Параметр | Назначение |
|---|---|---|
| `DB_PASSWORD` | `ConnectionStrings:DefaultConnection` | пароль PostgreSQL |
| `JWT_KEY` | `Jwt:Key` | ключ подписи токенов, не короче 32 символов |
| `ADMIN_PASSWORD` | `Seed:AdminPassword` | пароль первого администратора (8+ символов, есть цифра) |
| `SEED_DEMO_DATA` | `Seed:DemoData` | загружать демо-данные при первом запуске (`true`) |
| `CORS_ORIGIN` | `Cors:Origins` | адрес фронтенда |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`, `SMTP_USERNAME`, `SMTP_PASSWORD` | `Smtp` | настоящая почта; по умолчанию — smtp4dev |

Бизнес-правила меняются без перекомпиляции: `Pricing` (коэффициенты, скидки), `Booking` (сроки оплаты,
порог Confirmed), `Penalties` (шкалы штрафов: зарубежные, внутренние туры, гостевые дома), `Localization`
(`BaseCurrency` = TJS, страна агентства, часовой пояс, языки, валюты показа), `Currency:MaxRateAgeHours`,
`Jobs` (интервалы и cron фоновых задач), `Cache`.

Любой параметр переопределяется переменной окружения с `__` вместо `:`, например
`Jobs__PartnerPayoutCron="0 * * * * ?"` — запуск выплат каждую минуту для проверки.

## Локальная разработка без контейнера API

Нужен .NET SDK 10. База и SMTP — в Docker с открытыми портами (`5432` и `2525`):

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d database smtp4dev
dotnet tool restore
cd src/TravelAgency.WebApi
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=travelagency;Username=postgres;Password=<DB_PASSWORD>"
dotnet user-secrets set "Jwt:Key" "<ключ не короче 32 символов>"
dotnet user-secrets set "Seed:AdminPassword" "<пароль администратора>"
dotnet run
```

Swagger — http://localhost:5000/swagger. Примеры запросов — [TravelAgency.http](TravelAgency.http)
(VS Code REST Client, Rider, Visual Studio). Локальный PostgreSQL 19 без Docker тоже подходит — укажите его
порт в строке подключения.

Новая миграция:

```bash
dotnet ef migrations add <Имя> -p src/TravelAgency.Infrastructure -s src/TravelAgency.WebApi -o Persistence/Migrations
```

Миграции применяются автоматически при старте API.

## Тесты

```bash
dotnet test
```

xUnit-тесты проверяют контрольные примеры ТЗ: расчёт 5.4 (1 510 227 / предоплата 453 068), примеры 1 и 2
из 12.6 (1 215 / 122 / 1 093 и 750 / 75 / 675), границы шкал штрафов, номера телефонов, переход статусов,
перевод валют и ориентировочные цены, валидность профилей AutoMapper.

## Резервная копия базы

Копия (файл появится в текущей папке):

```bash
docker compose exec -T database pg_dump -U postgres -d travelagency -Fc > travelagency_$(date +%F).dump
```

PowerShell: `docker compose exec -T database pg_dump -U postgres -d travelagency -Fc -f /tmp/backup.dump; docker compose cp database:/tmp/backup.dump ./travelagency.dump`

Восстановление (API лучше остановить, чтобы не было подключений):

```bash
docker compose stop api
docker compose exec -T database pg_restore -U postgres -d travelagency --clean --if-exists < travelagency_2026-12-17.dump
docker compose start api
```

Ежедневная копия на сервере — строка в `crontab -e`:

```
0 3 * * * cd /opt/TravelAgency && docker compose exec -T database pg_dump -U postgres -d travelagency -Fc > /opt/backups/travelagency_$(date +\%F).dump
```

## Деплой на сервер (Ubuntu VPS)

1. Арендовать VPS на Ubuntu и подключиться по SSH.
2. Установить Docker и Nginx:
   ```bash
   sudo apt update
   sudo apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx
   ```
3. Забрать код и создать `.env` с настоящими секретами (длинные случайные `DB_PASSWORD`, `JWT_KEY`,
   `ADMIN_PASSWORD`; `CORS_ORIGIN` — адрес фронтенда; `SMTP_*` — настоящая почта; `SEED_DEMO_DATA=false`,
   если демо-данные не нужны):
   ```bash
   sudo git clone <репозиторий> /opt/TravelAgency && cd /opt/TravelAgency
   sudo cp .env.example .env && sudo nano .env && sudo chmod 600 .env
   ```
4. Запустить и проверить:
   ```bash
   sudo docker compose up -d --build
   sudo docker compose ps
   curl -I http://localhost:5000/swagger/index.html
   ```
   API слушает только `127.0.0.1:5000`, база наружу не открыта.
5. Nginx как reverse proxy — готовый файл [deploy/nginx.conf](deploy/nginx.conf):
   ```bash
   sudo cp deploy/nginx.conf /etc/nginx/sites-available/travelagency
   sudo nano /etc/nginx/sites-available/travelagency      # server_name — ваш домен
   sudo ln -s /etc/nginx/sites-available/travelagency /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
6. В DNS домена добавить A-запись на IP сервера.
7. HTTPS: `sudo certbot --nginx -d <домен>` — сертификат продлевается автоматически.
   Проверка: `https://<домен>/swagger` открывается с замком.
8. Обновление: `cd /opt/TravelAgency && sudo git pull && sudo docker compose up -d --build` — миграции применятся при старте.

Упрощённый вариант без VPS — Railway: подключить репозиторий, добавить PostgreSQL, указать Dockerfile
`src/TravelAgency.WebApi/Dockerfile` и переменные `ConnectionStrings__DefaultConnection`, `Jwt__Key`,
`Seed__AdminPassword`, `Smtp__*`.

## Структура

```
src/TravelAgency.Domain/          сущности и перечисления, без пакетов
src/TravelAgency.Application/     DTO, сервисы, расчёт цены и штрафов, профили AutoMapper, Options
src/TravelAgency.Infrastructure/  EF Core (AppDbContext, конфигурации, миграции, демо-данные), Identity, JWT, почта, Quartz
src/TravelAgency.WebApi/          контроллеры, middleware, фоновые сервисы, Program.cs, Dockerfile
tests/TravelAgency.Tests/         xUnit
deploy/nginx.conf                 reverse proxy для сервера
```

Все методы — под `/api/v1`, ответы — в формате `GenericResponse` (`success`, `code`, `message`, `data`, `errors`),
списки — `PagedResponse` (`pageNumber`, `pageSize`, `totalRecords`, `totalPages`). Язык каталога выбирается
заголовком `Accept-Language: en` (по умолчанию русский).

## Фоновые задачи

| Задача | Расписание по умолчанию |
|---|---|
| Истечение неоплаченных броней туров (72 ч) и гостевых домов (24 ч) | каждые 5 минут |
| Отправка писем из очереди | постоянно |
| Завершение броней после окончания тура / выезда из дома | ежедневно 02:00 |
| Статусы выездов, отмена выездов с недобором группы | ежедневно 02:10 |
| Напоминания должникам | ежедневно 09:00 |
| Выплаты партнёрам за прошлый месяц | 1-го числа в 03:00 |

Cron и бизнес-даты считаются по часовому поясу агентства (`Localization:TimeZone`, Asia/Dushanbe); в базе время хранится в UTC.

## Фронтенд (web/)

Сайт для компьютера на React + TypeScript + Vite. `docker compose up --build` собирает фронтенд в `web/Dockerfile` и запускает Nginx на http://localhost. Nginx отдаёт SPA-маршруты при прямом открытии и обновлении страницы и проксирует `/api` и `/share` в контейнер API. Порты можно переопределить переменными `WEB_PORT` (по умолчанию 80), `API_PORT` (5000) и `SMTP_UI_PORT` (3000). Для правильных абсолютных ссылок Open Graph после подключения домена задайте API переменную `Share__PublicOrigin` с публичным адресом сайта (например, `https://ваш-домен`). Без неё API использует адрес текущего запроса.

Для локальной разработки нужны Node.js 22+ и запущенный backend на http://localhost:5000:

```
cd web
npm ci
npm run dev        # http://localhost:5173, /api проксируется в backend
npm run api:types  # обновить типы из Swagger
npx playwright test
```

Для другого адреса API при разработке задайте `VITE_API_PROXY`. Для браузерных тестов на собранном сайте задайте `E2E_BASE_URL`. По текущему решению владельца стандартный `npx playwright test` запускает Chrome на 1440 px. Ранее выполненная проверка Ф-10 в Firefox, WebKit и на ширинах 1024–1920 px сохранена в `docs/PLAN.md`; повторять её для каждого следующего этапа не требуется.

Контакты на странице `/about`, в подвале и в карточках броней читает публичный `GET /api/v1/settings/public`. В разделе `PublicSettings` конфигурации API задайте `Phone`, `WhatsApp`, `Telegram` (имя пользователя), `Email`, `Address` и `WorkingHours`. Пока поля пусты, сайт не создаёт ссылки на вымышленные контакты. При локальном запуске используйте user-secrets или переменные окружения вида `PublicSettings__Phone`. Для Docker Compose передайте эти переменные сервису `api` через локальный override-файл, который не добавляется в Git.
