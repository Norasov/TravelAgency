# ТЗ: Информационная система туристического агентства «TravelAgency»

> Текстовая копия TZ.pdf (редакция с PostgreSQL 19 и разделом 13 для фронтенда, 49 страниц, 17.12.2026). Перенесено из PDF; таблицы даны построчно в порядке «колонка 1 → колонка 2 → колонка 3», кроме таблицы раздела 13. При расхождении с TZ.pdf приоритет у PDF. Раздел 12 дополняет разделы 1–11 и имеет приоритет там, где они расходятся; раздел 13 — доработки backend для фронтенда.


## 1. Общие сведения

Система автоматизирует работу турагентства: каталог туров и направлений,
база клиентов, бронирование мест на конкретные даты и автоматический
расчёт стоимости поездки. Рабочее название — «TravelAgency». Проект —
серверное приложение ASP.NET Core Web API; интерфейс для проверки и сдачи
— Swagger. Валюта расчётов — тенге (KZT).
ТЗ построено на 22 лекциях курса softclub.tj — от Dependency Injection до деплоя
на сервер. Всё, чего в лекциях не было, вынесено в пункты «по желанию».

### 1.1. Цели

Оформлять бронь одним запросом, без ручных расчётов в Excel.
Исключить ошибки в цене: стоимость всегда считает система по единой
формуле.
Не допускать продажу мест сверх наличия (овербукинг).
Хранить историю клиентов, броней и оплат.
Давать руководителю отчёты по продажам, направлениям и менеджерам.

### 1.2. Роли пользователей

Роль Кто это Что может
Admin Руководитель
агентства
Создаёт сотрудников, ведёт справочники
(страны, направления, отели, типы номеров,
питание, услуги), видит все отчёты, может
всё, что менеджер
Manager Турагент в офисе Ведёт клиентов, туры и даты выездов,
оформляет брони, принимает оплаты,
отменяет брони
Client Покупатель тура Регистрируется, смотрит каталог, считает
стоимость, бронирует тур на себя, видит
свои брони и оплаты, отменяет свою бронь
Роли хранятся в ASP.NET Core Identity (таблицы AspNetRoles и AspNetUserRoles) и
передаются внутри JWT-токена.

### 1.3. Термины

Направление — страна + город или курорт (например, «Турция, Анталья»).
Тур — описание поездки: направление, отель, длительность, базовая цена.
Выезд — конкретные даты тура с ограниченным числом мест и сезонным
коэффициентом цены. У одного тура много выездов.
Клиент — заказчик, который оформляет и оплачивает бронь.
Турист — человек, который едет по брони. Клиент может бронировать и на
других людей.
Бронь — заказ клиента на выезд с составом туристов, номером, питанием и
услугами.

### 1.4. Объём проекта

Обязательно По желанию
Web API со Swagger, PostgreSQL, EF Core Веб-интерфейс на React
Identity + JWT, роли, сброс пароля по email Вход через Google
Туры, клиенты, направления,
бронирование, расчёт стоимости, оплаты,
отчёты
PDF-ваучеры и выгрузка отчётов в
Excel
Логи, middleware, кэш, фоновые задачи Redis вместо IMemoryCache
Docker Compose и деплой на сервер с HTTPS Автотесты (xUnit)

## 2. Технологии и архитектура

Проект — ASP.NET Core Web API на .NET 10 с базой PostgreSQL. Локально всё
запускается одной командой docker compose up , а затем тот же файл
разворачивается на сервере (раздел 11).

### 2.1. Стек

Тема Технология Лекция
Платформа C#, .NET 10, ASP.NET Core Web API —
Тема Технология Лекция
База данных и
ORM
PostgreSQL 19; EF Core: пакеты
Microsoft.EntityFrameworkCore,
Npgsql.EntityFrameworkCore.PostgreSQL,
Microsoft.EntityFrameworkCore.Design
EF Core Basics
Связи и
настройка
таблиц
Навигационные свойства, Fluent API —
один класс IEntityTypeConfiguration<T>
на сущность
Entity Relationships,
EF Configurations
Запросы LINQ (method syntax), IQueryable, Include,
Select в DTO, Join / GroupJoin в отчётах
LINQ Basics, Joining
in LINQ
DTO и маппинг CreateXDto, UpdateXDto, XDto,
XListItemDto; AutoMapper 14.x (последняя
бесплатная версия)
DTO, AutoMapper
Внедрение
зависимостей
Встроенный контейнер builder.Services Dependency
Injection
Формат ответов GenericResponse<T>, PagedResponse<T>,
классы-фильтры
Generic Response
Пользователи и
вход
ASP.NET Core Identity, JWT Bearer Identity,
Authentication
Права доступа [Authorize(Roles = ...)], политика на claim Role-Based
Authorization
Почта IEmailSender + MailKit (SMTP) Extended Identity
Логи Встроенный ILogger<T>,
структурированные сообщения
Logging
Middleware Свои классы: обработка ошибок и
логирование запросов
Middleware
Фоновые задачи BackgroundService, Quartz.NET Background Tasks
Кэш IMemoryCache (Redis — по желанию) Caching
CORS и версии
API
Именованная CORS-политика,
Asp.Versioning (URL /api/v1)
CORS & API
Versioning
Документация Swagger: UseSwagger / UseSwaggerUI Middleware
Контейнеры Multi-stage Dockerfile, .dockerignore,
Docker Compose
Docker, Dockerizing,
Docker Compose
Тема Технология Лекция
Сервер Ubuntu VPS + Nginx + домен + Certbot
(HTTPS), или Railway
DevOps, Deploying

### 2.2. Слои (Clean Architecture)

Сервер делится на 4 проекта. Зависимости идут только внутрь: WebApi →
Application → Domain; Infrastructure реализует интерфейсы из Application.
Domain — сущности и перечисления. Без атрибутов EF, без логов, без
внешних пакетов.
Application — DTO, интерфейсы сервисов ( ITourService , IBookingService …),
сервисы с бизнес-логикой, PriceCalculator , профили AutoMapper,
GenericResponse / PagedResponse , фильтры, интерфейс IAppDbContext .
Infrastructure — AppDbContext : IdentityDbContext<AppUser> , конфигурации
Fluent API, миграции, начальные данные, JwtTokenService , EmailSender
(MailKit), Quartz-задачи.
WebApi — контроллеры, middleware, BackgroundService , Program.cs (DI,
Identity, JWT, CORS, версии, Swagger).
архитектура · 4 слоя сервера, браузер и БД
Клиент (Swagger, Postman или React) общается только с WebApi. К базе
обращается только Infrastructure, а вся логика цен и броней живёт в Application.

### 2.3. Регистрация сервисов (DI)

Все сервисы регистрируются в builder.Services ; ни один сервис не создаётся
через new . Контроллер зависит от интерфейса, а не от класса:
builder.Services.AddScoped<ITourService, TourService>() .
Что Время
жизни
Почему
AppDbContext (AddDbContext) Scoped Один на HTTP-запрос. DbContext
как Singleton — ошибка из лекции
Сервисы: ITourService,
IBookingService и др.
Scoped Работают с DbContext
Что Время
жизни
Почему
IPriceCalculator Scoped Читает из БД число поездок
клиента для скидки
IJwtTokenService, IEmailSender Scoped Как в лекциях
IMemoryCache
(AddMemoryCache)
Singleton Один кэш на всё приложение
BackgroundService
(AddHostedService)
Singleton DbContext получает через
IServiceScopeFactory
AutoMapper (AddAutoMapper) — Профили ищутся в сборке
Application
Правило: в конструкторе не больше 4–5 зависимостей. Если больше — сервис
делится на два.

### 2.4. Конвейер middleware

Порядок в Program.cs важен: сначала ошибки и логи, затем CORS, потом
аутентификация и только после неё авторизация.
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseSwagger();
app.UseSwaggerUI();
app.UseRouting();
app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
ExceptionHandlingMiddleware (HttpContext + RequestDelegate next) ловит
любое исключение, пишет его в лог уровнем Error и отдаёт GenericResponse
с кодом 500 без stack trace.
RequestLoggingMiddleware пишет метод, путь, код ответа и время
выполнения. Запрос дольше 1 секунды — уровень Warning.
Swagger включён и на сервере, чтобы проект можно было проверить после
деплоя.
Бизнес-логики в middleware нет: бронирование, цены и оплаты — только в
сервисах.

### 2.5. Структура репозитория

TravelAgency/
├── src/
│ ├── TravelAgency.Domain/
│ ├── TravelAgency.Application/
│ ├── TravelAgency.Infrastructure/
│ └── TravelAgency.WebApi/
│ └── Dockerfile
├── deploy/
│ └── nginx.conf
├── .dockerignore
├── docker-compose.yml
├── .env.example
├── TravelAgency.http # все запросы для проверки
└── README.md

## 3. Модель данных

База состоит из 14 таблиц проекта и стандартных таблиц Identity. Центр модели
— Bookings: бронь связывает клиента, выезд, номер, питание, туристов, услуги и
оплаты. Первичные ключи — Guid , суммы — decimal(12,2) в тенге, дата-время
— timestamptz в UTC.
модель данных · 15 таблиц в 4 группах
Стрелка идёт от главной таблицы к зависимой. Bookings также ссылается на
RoomTypes и MealPlans; AppUser связан с Payments и BookingStatusHistory через
UserId.

### 3.1. Пользователи (Identity)

Пользователи хранятся в таблицах ASP.NET Core Identity. Класс AppUser :
IdentityUser<Guid> добавляет поля FullName, IsActive, CreatedAt. Роли Admin,
Manager, Client лежат в AspNetRoles, связь пользователя с ролью — в
AspNetUserRoles. Пароли хеширует UserManager, своего поля PasswordHash в
проекте нет.

### 3.2. Справочники

Таблица Поля Правила
Countries Id, Name, VisaRequired Name уникально
Destinations Id, CountryId, Name (город или
курорт), Description, ImageUrl,
IsActive
Пара (CountryId, Name)
уникальна
Таблица Поля Правила
Hotels Id, DestinationId, Name, Stars,
Address, Description, IsActive
Stars от 1 до 5
RoomTypes Id, Name, PriceCoefficient От 1.00 до 3.00. Пример: Standard
1.00, Superior 1.15, Family 1.30, Suite
1.60
MealPlans Id, Code, Name, PricePerNight Code: RO, BB, HB, FB, AI. Цена — за
1 человека за ночь
ExtraServices Id, Name, PriceType, Price, IsActive PriceType: PerBooking, PerPerson,
PerPersonPerDay

### 3.3. Clients — клиенты

Поле Тип Правила
Id Guid Первичный ключ
LastName, FirstName string(100) Обязательны
MiddleName string(100) Необязательно
BirthDate date Обязательно, клиенту не меньше 18
лет
Phone string(20) Обязательно, уникально, формат
+7XXXXXXXXXX
Email string(150) Необязательно, уникально, если
указан
PassportNumber,
PassportExpiry
string(20), date Необязательно
Notes string(1000) Заметки менеджера
UserId Guid? Аккаунт в Identity, если клиент
зарегистрировался сам
CreatedAt, IsDeleted timestamptz,
bool
Удаление только «мягкое»

### 3.4. Tours и TourDepartures — туры и выезды

Поле Тип Правила
Tours.Id Guid Первичный ключ
Title string(150) Обязательно
DestinationId, HotelId Guid Отель должен быть в том же
направлении
TourType enum Beach, Excursion, Ski, Health,
Combined
Nights int От 1 до 30
BasePrice decimal Больше 0. Цена за 1 взрослого:
перелёт + номер Standard, без
питания
Description, Included text Описание и что входит в тур
ImageUrl, IsActive, CreatedAt,
UpdatedAt
— —
TourDepartures.Id Guid Первичный ключ
TourId Guid Ссылка на тур
StartDate, EndDate date EndDate = StartDate + Nights,
считается автоматически
TotalSeats int Больше 0
ReservedSeats int От 0 до TotalSeats
SeasonCoefficient decimal(4,2) От 0.80 до 2.00 (низкий сезон < 1,
высокий > 1)
Status enum Open, Closed, Cancelled, Completed

### 3.5. Bookings — брони

Поле Тип Правила
Id Guid Первичный ключ
Number string(20) Уникально, формат TA-ГГГГ-000123
— номер для людей
Поле Тип Правила
ClientId, TourDepartureId Guid Обязательны
ManagerId Guid? Кто оформил. Пусто, если бронь
создал сам клиент
RoomTypeId, MealPlanId Guid Обязательны
AdultsCount, ChildrenCount,
InfantsCount
int Взрослых не меньше 1
Status enum New, Confirmed, Paid, Completed,
Cancelled, Expired (раздел 6)
BaseAmount, MealAmount,
ServicesAmount
decimal Части стоимости (раздел 5)
DiscountPercent, DiscountAmount decimal Итоговая скидка
TotalAmount, PaidAmount,
PenaltyAmount
decimal К оплате, оплачено, штраф при
отмене
ExpiresAt timestamptz Срок внесения предоплаты
CreatedAt, ConfirmedAt,
CancelledAt
timestamptz —
CancelReason, Comment string(1000) —

### 3.6. Таблицы внутри брони

Таблица Поля Правила
BookingTourists Id, BookingId, LastName,
FirstName, BirthDate,
PassportNumber,
PassportExpiry, Category
Category (Adult / Child /
Infant) считается по
возрасту на дату выезда
BookingServices Id, BookingId, ExtraServiceId,
UnitPrice, Quantity, Amount
UnitPrice копируется из
справочника в момент
брони
Payments Id, BookingId, Type (Payment /
Refund), Method (Cash / Card /
BankTransfer), Amount, PaidAt,
UserId, Comment
Amount больше 0
Таблица Поля Правила
BookingStatusHistory Id, BookingId, FromStatus,
ToStatus, ChangedAt, UserId,
Comment
Пишется при каждой смене
статуса
Важное правило: цены в брони фиксируются в момент оформления. Если
потом изменить цену тура или питания, старые брони не пересчитываются.

### 3.7. Типы связей

Связь Тип Как сделана
AppUser ↔ Client Один-к-одному,
необязательная
Внешний ключ
Client.UserId (Guid?),
навигация
AppUser.Client?
Country → Destinations →
Hotels → Tours →
TourDepartures
Один-ко-многим Внешний ключ +
коллекция в главной
сущности
Client → Bookings,
TourDeparture → Bookings
Один-ко-многим ClientId, TourDepartureId
Booking → BookingTourists,
Payments,
BookingStatusHistory
Один-ко-многим BookingId
Booking ↔ ExtraService Многие-ко-многим через
явную join-сущность
BookingServices
У связи свои данные:
UnitPrice, Quantity,
Amount
Связанные данные загружаются через Include() только там, где они нужны.
Наружу отдаётся только DTO — без больших вложенных графов объектов.

### 3.8. Настройка через Fluent API

Сущности в Domain — без атрибутов. Все правила базы — в
Infrastructure/Configurations, один класс IEntityTypeConfiguration<T> на
сущность; подключаются через
modelBuilder.ApplyConfigurationsFromAssembly(...) .
Длины и обязательность: HasMaxLength , IsRequired .
Деньги: HasPrecision(12, 2) .
Уникальные индексы: Clients.Phone, Clients.Email, Bookings.Number,
Countries.Name, (Destinations.CountryId, Name).
Индексы для фильтров: TourDepartures.StartDate, Bookings.Status.
CHECK-ограничения: ReservedSeats <= TotalSeats, Amount > 0, Stars от 1 до 5.
Удаление: DeleteBehavior.Restrict для связей с бронями (нельзя удалить
клиента или выезд, у которых есть брони); Cascade — только для таблиц
внутри брони.
Перечисления хранятся строкой: HasConversion<string>() .
Мягкое удаление клиентов: HasQueryFilter(c => !c.IsDeleted) .
Строка подключения — ConnectionStrings:DefaultConnection в
appsettings.json (в Docker — Host=database ). Таблицы создаются только
миграциями ( dotnet ef migrations add , dotnet ef database update ); при старте
приложения миграции применяются автоматически и загружаются демо-
данные.

## 4. Функциональные требования

Система состоит из 10 модулей. Каждое требование имеет номер (ФТ-x.y), чтобы
на него можно было ссылаться при проверке и сдаче.

### 4.1. Регистрация, вход и пароли

1. ФТ-1.1. Регистрация клиента: UserManager.CreateAsync создаёт пользователя
с ролью Client и его карточку в Clients. Ошибки Identity (занятый email, слабый
пароль) возвращаются в поле errors .
2. ФТ-1.2. Вход по email и паролю через SignInManager.CheckPasswordSignInAsync .
При успехе IJwtTokenService выдаёт JWT на 8 часов с claims: NameIdentifier,
Name, Email, Role.
3. ФТ-1.3. Требования к паролю (через IdentityOptions): не короче 8 символов,
хотя бы одна цифра. После 5 неверных попыток — блокировка на 15 минут
(Lockout).
4. ФТ-1.4. Роли Admin, Manager, Client и первый администратор создаются при
старте через RoleManager и UserManager (логин и пароль админа — из
переменных окружения).
5. ФТ-1.5. Сотрудников создаёт только Admin ( AddToRoleAsync ). Admin может
заблокировать пользователя (IsActive = false) — тот больше не сможет
войти.
6. ФТ-1.6. «Забыли пароль»: GeneratePasswordResetTokenAsync + письмо со
ссылкой. Ответ всегда одинаковый — нельзя узнать, существует ли такой
email.
7. ФТ-1.7. Сброс пароля: ResetPasswordAsync по токену из письма. Неверный или
просроченный токен — ошибка 400.
8. ФТ-1.8. Запрос без токена или с неверным токеном — 401. Токен есть, а прав
нет — 403. Роль берётся только из токена, никогда из тела запроса.
9. ФТ-1.9. Политика ActiveStaffOnly (claim IsActive = true + роль Admin или
Manager) закрывает панель сотрудника — пример claims-based авторизации.

### 4.2. Клиенты

1. ФТ-2.1. Создание, просмотр, изменение и «мягкое» удаление клиента
(CreateClientDto, UpdateClientDto, ClientDto, ClientListItemDto).
2. ФТ-2.2. Список с поиском по ФИО, телефону, email, сортировкой и пагинацией
— ответ PagedResponse<ClientListItemDto> .
3. ФТ-2.3. Карточка клиента: данные, его брони, сумма покупок, число
завершённых поездок.
4. ФТ-2.4. Нельзя создать двух клиентов с одним телефоном или email.
5. ФТ-2.5. Клиента с активными бронями (New, Confirmed, Paid) удалить нельзя.

### 4.3. Направления и справочники

1. ФТ-3.1. Admin ведёт справочники: страны, направления, отели, типы номеров,
питание, доп. услуги.
2. ФТ-3.2. Направление с турами нельзя удалить — только сделать
неактивным.
3. ФТ-3.3. Страница направления: описание, фото, отели и активные туры.
4. ФТ-3.4. Справочники отдаются из кэша и сбрасываются из него при любом
изменении (раздел 9.3).

### 4.4. Туры и выезды

1. ФТ-4.1. Manager создаёт и редактирует туры: название, направление, отель,
тип, число ночей, базовая цена, описание.
2. ФТ-4.2. К туру добавляются выезды: дата начала, число мест, сезонный
коэффициент. Дата окончания считается сама.
3. ФТ-4.3. Каталог туров с фильтром TourFilter : страна, направление, тип,
даты от–до, цена от–до, число ночей, звёзды отеля, только со свободными
местами. Фильтры добавляются в IQueryable только если заполнены.
4. ФТ-4.4. Карточка тура: описание, отель, ближайшие выезды со свободными
местами и ценой «от».
5. ФТ-4.5. Нельзя создать выезд в прошлом. Нельзя уменьшить TotalSeats ниже
уже забронированных мест.
6. ФТ-4.6. Отмена выезда: все его активные брони → Cancelled без штрафа,
клиентам — полный возврат и письмо.

### 4.5. Бронирование

1. ФТ-5.1. Оформление брони (CreateBookingDto): клиент, выезд, тип номера,
питание, число взрослых, детей и младенцев, доп. услуги, комментарий.
2. ФТ-5.2. Стоимость считает PriceCalculator (раздел 5), разбивка
сохраняется в брони.
3. ФТ-5.3. Места резервируются сразу. Проверка свободных мест и резерв — в
одной транзакции.
4. ФТ-5.4. Номер брони генерируется автоматически: TA-2026-000123.
5. ФТ-5.5. Список туристов (ФИО, дата рождения, паспорт). Число туристов по
категориям должно совпадать с указанным в брони.
6. ФТ-5.6. Список броней с фильтром BookingFilter (статус, даты выезда,
клиент, менеджер, направление) и пагинацией.
7. ФТ-5.7. Отмена брони с причиной и автоматическим расчётом штрафа
(раздел 6).
8. ФТ-5.8. Изменить состав или услуги можно только в статусе New; стоимость
пересчитывается.
9. ФТ-5.9. Каждая смена статуса пишется в историю (кто, когда, из какого
статуса в какой) и в лог уровнем Information.

### 4.6. Расчёт стоимости

1. ФТ-6.1. Отдельный метод-калькулятор: выезд, номер, питание, состав,
услуги → цена без создания брони.
2. ФТ-6.2. Итог с разбивкой: проживание и перелёт, питание, услуги, скидки,
итого, предоплата.
3. ФТ-6.3. Скидки применяются автоматически (раздел 5.3); Manager может
добавить ручную скидку до 10%.
4. ФТ-6.4. Расчёт делается только на сервере. Клиент не может прислать свою
цену — в DTO нет таких полей (защита от overposting).

### 4.7. Оплаты

1. ФТ-7.1. Manager вносит оплату: сумма, способ (наличные, карта, перевод),
дата.
2. ФТ-7.2. Сумма оплат не может превышать TotalAmount.
3. ФТ-7.3. Оплачено ≥ 30% → Confirmed, 100% → Paid.
4. ФТ-7.4. При отмене система считает сумму к возврату (оплачено минус
штраф) и создаёт Payment с типом Refund.

### 4.8. Отчёты

Отчёты строятся LINQ-запросами на стороне БД ( GroupBy , Join , GroupJoin , Sum ,
Count ), без загрузки всех строк в память.
1. ФТ-8.1. Продажи за период: число броней, туристов, выручка, отмены.
2. ФТ-8.2. Популярные направления и туры: топ-10 по числу броней и выручке.
3. ФТ-8.3. Продажи по менеджерам (left join: менеджер без продаж тоже в
отчёте, с нулями).
4. ФТ-8.4. Загрузка выездов: свободно / занято мест по ближайшим датам.
5. ФТ-8.5. Должники: до выезда меньше 14 дней, а оплата не 100%.

### 4.9. Возможности клиента

1. ФТ-9.1. Каталог, карточка тура и калькулятор доступны без входа
( [AllowAnonymous] ).
2. ФТ-9.2. Клиент создаёт бронь только на себя: ClientId берётся из токена, а не
из запроса.
3. ФТ-9.3. Клиент видит только свои брони и оплаты; чужая бронь — 404.
4. ФТ-9.4. Клиент может отменить свою бронь; штраф считается по тем же
правилам.

### 4.10. Уведомления по email

1. ФТ-10.1. Письма клиенту: бронь создана (номер, сумма, срок предоплаты),
подтверждена, оплачена, отменена (штраф и возврат), напоминание об
оплате, сброс пароля.
2. ФТ-10.2. Письма не отправляются внутри HTTP-запроса: сервис кладёт
письмо в очередь, а фоновый EmailSenderService отправляет его через
IEmailSender (раздел 6.3).
3. ФТ-10.3. Настройки SMTP (host, порт 587, логин, пароль) — в user-secrets или
переменных окружения. Для тестов — Mailtrap или smtp4dev.

## 5. Алгоритм расчёта стоимости

Стоимость = проживание с перелётом + питание + доп. услуги − скидка. Расчёт
делает один класс PriceCalculator в слое Application; им пользуются и
калькулятор, и создание брони.

### 5.1. Входные данные

Обозначение Что это Откуда
BasePrice Цена тура за 1 взрослого Tours
N Кол-во ночей Tours
k_season Сезонный коэффициент TourDepartures
k_room Коэффициент типа номера RoomTypes
M Цена питания за человека в ночь MealPlans
A, C, I Взрослые (12+ лет), дети (2–11 лет), младенцы
(до 2 лет)
Форма брони
Возраст считается на дату начала выезда. Ребёнок платит 70% от взрослого за
проживание и питание. Младенец едет бесплатно и не занимает место. Мест
списывается A + C.

### 5.2. Формулы

Шаг 1. Расчётное число человек:
P = A + 0.7 × C
Шаг 2. Проживание с перелётом и питание:
Base = BasePrice × k_season × k_room × P
Meal = M × N × P
Шаг 3. Доп. услуги — сумма по всем выбранным, по типу цены:
PerBooking: Price × 1
PerPerson: Price × (A + C)
PerPersonPerDay: Price × (A + C) × (N + 1)
Шаг 4. Скидка и итог:
Subtotal = Base + Meal + Services
d = min( max(d_early, d_loyal, d_group) + d_manual ; 15% )
Discount = Subtotal × d
Total = Subtotal − Discount
Prepay = Total × 30% (100%, если до выезда < 14 дней)
Каждая часть округляется до целого тенге ( MidpointRounding.AwayFromZero ).
Все вычисления — в типе decimal , не double .

### 5.3. Скидки

Скидка Условие Размер
Раннее бронирование
(d_early)
До выезда 60 дней и больше 7%
Постоянный клиент (d_loyal) У клиента 3 и более броней в статусе
Completed
5%
Группа (d_group) A + C ≥ 6 5%
Ручная (d_manual) Указывает менеджер, с комментарием 0–10%
Автоматические скидки не складываются: берётся наибольшая. Ручная
добавляется сверху. Итоговая скидка не больше 15%. Проценты хранятся в
appsettings.json (секция Pricing ) и читаются через IOptions<PricingOptions> ,
а не зашиваются в код.

### 5.4. Пример расчёта

Тур «Анталья, 7 ночей», BasePrice 350 000 ₸. Выезд в высокий сезон (k_season =
1.20), номер Superior (k_room = 1.15), питание AI (12 000 ₸ за ночь). Едут 2 взрослых и
ребёнок 7 лет. Услуги: трансфер (15 000 ₸, PerPerson) и страховка (2 000 ₸,
PerPersonPerDay). Бронь за 75 дней до выезда.
Строка Расчёт Сумма, ₸
P 2 + 0.7 × 1 2.7
Проживание и перелёт 350 000 × 1.20 × 1.15 × 2.7 1 304 100
Питание 12 000 × 7 × 2.7 226 800
Трансфер 15 000 × 3 45 000
Страховка 2 000 × 3 × 8 48 000
Строка Расчёт Сумма, ₸
Подытог 1 623 900
Скидка за раннее бронирование 7% 1 623 900 × 0.07 −113 673
Итого к оплате 1 510 227
Предоплата 30% 1 510 227 × 0.30 453 068
Этот пример — главная проверка PriceCalculator : метод
/api/v1/pricing/calculate на этих данных должен вернуть ровно 1 510 227 ₸. По
желанию его же можно оформить первым unit-тестом.

## 6. Бизнес-правила, статусы и фоновые задачи

У брони 6 статусов. Места резервируются при создании и освобождаются при
переходе в Cancelled или Expired. Часть переходов делают фоновые задачи (6.3).
статусы брони · 6 статусов, 8 переходов
Из Completed, Cancelled и Expired переходов нет — это конечные статусы.
Статус Значение Как попадает
New Создана, места удержаны, ждёт
предоплату
Создание брони менеджером или
клиентом
Confirmed Предоплата внесена Оплачено ≥ 30% от TotalAmount
Paid Оплачена полностью Оплачено 100% (из New сразу,
если заплатили всё)
Статус Значение Как попадает
Completed Поездка состоялась Quartz-задача: Paid и EndDate
прошла
Cancelled Отменена Отмена клиентом, менеджером
или вместе с выездом
Expired Аннулирована без оплаты BackgroundService: New и ExpiresAt
прошло

### 6.1. Правила

1. Бронировать можно только выезд со статусом Open, если до начала больше
3 дней и свободных мест ≥ A + C.
2. Резерв мест — одним атомарным запросом ExecuteUpdateAsync с условием
ReservedSeats + n <= TotalSeats . Если обновлено 0 строк — мест нет, ответ
409. Так два менеджера не продадут одно место.
3. ExpiresAt = CreatedAt + 72 часа. За это время нужна предоплата 30%.
4. Если при создании до выезда меньше 14 дней, предоплата = 100%.
5. Полная оплата — не позднее чем за 14 дней до выезда. Неоплаченные брони
попадают в отчёт «Должники» и получают напоминание.
6. Перед переходом в Paid все туристы должны быть внесены с паспортами.
Паспорт действует минимум 6 месяцев после EndDate.
7. Один турист (по номеру паспорта) не может быть в двух активных бронях
на пересекающиеся даты.
8. Смена статуса возможна только по стрелкам схемы. Другие переходы
(например, Cancelled → Paid) — ответ 409.

### 6.2. Штраф при отмене

Штраф считается от TotalAmount по числу дней до выезда на момент отмены.
Возврат = max(PaidAmount − штраф, 0).
Дней до выезда Штраф
30 и больше 0%
15–29 25%
7–14 50%
меньше 7 100%
Если выезд отменило агентство — штраф 0%, возвращается всё. Бронь в
статусе New отменяется без штрафа.

### 6.3. Фоновые задачи

Непрерывная работа и простой таймер — на BackgroundService ; задачи по
точному расписанию — на Quartz.NET (cron). Время расписания — UTC+5.
Задача Чем сделана Когда Что делает
BookingExpirationService BackgroundService +
Task.Delay
Каждые 5
минут
New с истёкшим
ExpiresAt →
Expired, места
возвращаются
EmailSenderService BackgroundService +
очередь
Channel<EmailMessage>
Постоянно Берёт письма
из очереди и
отправляет
через
IEmailSender
BookingCompletionJob Quartz.NET, cron 0 0 2 *
* ?
Каждый
день в
02:00
Paid с
прошедшей
EndDate →
Completed
DepartureStatusJob Quartz.NET, cron 0 10 2
* * ?
Каждый
день в
02:10
Выезд за 3 дня
до начала →
Closed, после
EndDate →
Completed
Задача Чем сделана Когда Что делает
DebtorReminderJob Quartz.NET, cron 0 0 9 *
* ?
Каждый
день в
09:00
Письмо
клиентам, у
которых до
выезда < 14
дней, а оплата
не 100%
BackgroundService — Singleton, поэтому DbContext получает через
IServiceScopeFactory : новый scope на каждую итерацию. В Task.Delay
передаётся stoppingToken , чтобы приложение останавливалось сразу.
Quartz-задачи получают сервисы через конструктор — scope создаёт сам
Quartz.
Интервалы и cron-выражения хранятся в appsettings.json , чтобы при
проверке их можно было уменьшить.
Каждый запуск задачи пишет в лог: сколько броней обработано (Information)
или ошибку (Error).

## 7. REST API

Все адреса версионированы через URL: /api/v1/... (Asp.Versioning,
[ApiVersion("1.0")] , маршрут api/v{version:apiVersion}/[controller] , версия
по умолчанию 1.0, ReportApiVersions = true ). Данные — JSON. Роли: A — Admin, M
— Manager, C — Client, — — без входа. Admin имеет все права Manager.

### 7.1. Формат ответа

Каждый метод возвращает одинаковый конверт GenericResponse<T> . Сервис
создаёт его через GenericResponse<T>.Ok(data, message) или Fail(message,
code) , а контроллер только передаёт его: return StatusCode(result.Code,
result); .
{
"success": true,
"code": 200,
"message": "Бронь создана",
"data": { "id": "6f1c...", "number": "TA-2026-000123", "total": 1510227 },
"errors": []
}
Списки возвращают PagedResponse<T> — тот же конверт плюс pageNumber ,
pageSize , totalRecords , totalPages . Параметры: pageNumber (от 1), pageSize (1–
100, по умолчанию 20) и поля фильтра через [FromQuery] . Порядок в сервисе:
фильтры ( Where ) → CountAsync → OrderBy → Skip / Take → Select в DTO →
ToListAsync → PagedResponse .

### 7.2. Адреса

Метод Адрес Роль Что делает
POST /auth/register — Регистрация клиента
POST /auth/login — Вход, возвращает JWT и
срок его действия
POST /auth/forgot-password — Письмо со ссылкой сброса
пароля
POST /auth/reset-password — Новый пароль по токену
из письма
GET /auth/me все Текущий пользователь и
его роли
GET, POST /users A Список и создание
сотрудников
PATCH /users/{id}/status A Блокировка /
разблокировка
GET, POST /clients M Список (поиск, пагинация)
и создание
GET, PUT,
DELETE
/clients/{id} M Карточка, изменение,
мягкое удаление
GET /clients/{id}/bookings M Брони клиента
GET /countries, /destinations, /hotels — Справочники для
фильтров (из кэша)
POST, PUT,
DELETE
/countries, /destinations, /hotels A Изменение справочников
(сброс кэша)
GET / POST,
PUT
/room-types, /meal-plans,
/extra-services
— / A Чтение для всех,
изменение для админа
GET /tours — Каталог: TourFilter +
пагинация
Метод Адрес Роль Что делает
GET /tours/{id} — Карточка тура с
ближайшими выездами
POST, PUT,
DELETE
/tours, /tours/{id} M Управление турами
GET / POST /tours/{id}/departures — / M Выезды тура / добавить
выезд
PUT /departures/{id} M Изменить места,
коэффициент
POST /departures/{id}/cancel M Отмена выезда вместе с
бронями
POST /pricing/calculate — Расчёт стоимости без
создания брони
GET /bookings M Список: BookingFilter +
пагинация
GET /bookings/my C Свои брони
POST /bookings M, C Создать бронь (клиент —
только на себя)
GET /bookings/{id} M, C
(своя)
Детали: туристы, услуги,
оплаты, история
PUT /bookings/{id} M Изменение (только New) с
пересчётом цены
PUT /bookings/{id}/tourists M, C
(своя)
Список туристов
POST /bookings/{id}/payments M Внести оплату
POST /bookings/{id}/cancel M, C
(своя)
Отмена с причиной,
расчёт штрафа и возврата
GET /reports/sales?from=&to= A Продажи за период
GET /reports/top-destinations,
/reports/managers
A Популярные направления,
продажи менеджеров
GET /reports/occupancy,
/reports/debtors
M Загрузка выездов,
должники
Все адреса в таблице указаны без префикса /api/v1 .

### 7.3. Пример запроса расчёта

POST /api/v1/pricing/calculate
{
"departureId": "3b9e...",
"roomTypeId": "a41c...",
"mealPlanId": "d07f...",
"adults": 2,
"children": 1,
"infants": 0,
"extraServiceIds": ["5c2a...", "9e10..."],
"clientId": "77ad...",
"manualDiscountPercent": 0
}
В data ответа: baseAmount , mealAmount , servicesAmount , services[] (по каждой
услуге), subtotal , discounts[] (какие скидки сработали), discountPercent ,
discountAmount , total , prepayment .

### 7.4. Коды ответа

Код Когда
200 / 201 Успех / создано
400 Ошибка валидации — список ошибок в
errors
401 Не вошёл: нет токена, токен неверный или
истёк
403 Вошёл, но у роли нет прав
404 Запись не найдена (или чужая бронь для
клиента)
409 Нарушено бизнес-правило: нет мест,
неверный статус, переплата
500 Непредвиденная ошибка — детали только в
логе
Все ошибки, включая 401 и 403, приходят в том же формате GenericResponse с
понятным сообщением на русском языке.

## 8. Интерфейс

Основной интерфейс проекта — Swagger UI: через него проект проверяют и
сдают. Веб-интерфейс на React — по желанию.

### 8.1. Swagger

Доступен по адресу /swagger — локально и на сервере после деплоя.
Настроена кнопка Authorize (схема Bearer): токен из /auth/login
вставляется один раз и подставляется во все защищённые методы.
У каждого метода — описание (XML-комментарии) и список возможных
кодов ответа ( [ProducesResponseType] ).
Отдельный документ для версии v1.
В репозитории есть файл TravelAgency.http (или коллекция Postman) со
всеми запросами в порядке сценария из раздела 10.2.

### 8.2. Веб-интерфейс (по желанию)

Если делать фронтенд (React + TypeScript), он работает только через этот же API,
а его адрес добавляется в CORS-политику Frontend .
Экран Роль Что на нём
Каталог и карточка тура все Фильтры, список туров, выезды со
свободными местами
Калькулятор все Выбор номера, питания, состава, услуг и
разбивка цены
Мои брони C Статусы, оплаты, отмена
Клиенты, туры, выезды M Таблицы с поиском и формами
Новая бронь и карточка брони M Мастер из 4 шагов, оплаты, история,
отмена
Отчёты, справочники,
пользователи
A Таблицы и графики, формы
справочников

## 9. Нефункциональные требования

Эти требования отличают реальный проект от учебного: система безопасна,
быстра, пишет понятные логи и запускается на любом компьютере одной
командой.

### 9.1. Безопасность

Пароли хеширует Identity (с солью); вручную пароли не хешируются и не
сравниваются.
Проверка JWT: ValidateIssuer , ValidateAudience , ValidateLifetime ,
ValidateIssuerSigningKey — все true , ClockSkew = TimeSpan.Zero . Подпись
HmacSha256, ключ не короче 32 символов.
Секреты (ключ JWT, пароль БД, SMTP, пароль первого админа) — в user-
secrets или в файле .env , который не попадает в Git. В репозитории —
только .env.example .
Роль и Id пользователя берутся только из токена. Клиент видит только свои
данные — проверка владельца в сервисе.
Наружу — только DTO, никогда сущности из БД. Паспортные данные видят
только сотрудники и сам клиент.
CORS: именованная политика Frontend с точным списком адресов
( WithOrigins , адреса из настроек), AllowAnyOrigin не используется.
На сервере — только HTTPS (Nginx + Certbot). Порт PostgreSQL наружу не
открывается.
Запросы к БД — только через EF Core и LINQ, без склеивания SQL из строк.
Сообщения об ошибках не раскрывают внутренние детали (stack trace, SQL,
имена таблиц).

### 9.2. Логирование

Встроенный ILogger<T> через DI. Сообщения структурированные:
_logger.LogInformation("Бронь {BookingNumber} создана, сумма {Total}",
number, total) — без склеивания строк. Логи пишутся в WebApi, Application и
Infrastructure; в Domain логов нет.
Уровень Пример в проекте
Debug Результат расчёта цены по шагам (только в
Development)
Information Бронь создана, оплата принята, статус
изменён, фоновая задача отработала
Warning Не хватило мест, неверный ввод, неудачный
вход, запрос дольше 1 секунды
Error Исключение при сохранении, письмо не
отправилось
Уровень Пример в проекте
Critical Нет связи с базой данных
Никогда не попадают в лог: пароли, JWT-токены, токены сброса пароля,
секретные ключи, строка подключения, паспортные данные и телефоны.
Вместо личных данных пишется Id или номер брони.

### 9.3. Кэширование

IMemoryCache ( AddMemoryCache ) по схеме cache-aside через GetOrCreateAsync .
Что Ключ Срок
Справочники: страны,
направления, отели, номера,
питание, услуги
countries:all ,
destinations:all и т. д.
Sliding 2 мин +
absolute 30 мин
Описание тура (без выездов и
свободных мест)
tour:{id} Sliding 2 мин +
absolute 30 мин
Не кэшируется то, что должно быть точным: свободные места, брони,
оплаты, цена.
При каждом Create / Update / Delete сервис удаляет устаревшие ключи
( Remove ). Истечение срока — только страховка.
По желанию: Redis ( IDistributedCache , пакет
Microsoft.Extensions.Caching.StackExchangeRedis, сервис redis в docker-
compose, данные в JSON).

### 9.4. Надёжность и данные

Операции с деньгами и местами (создание брони, оплата, отмена) — в
транзакции: либо всё, либо ничего.
Демо-данные при первом запуске: 3 пользователя (по одному на роль), 5
стран, 10 направлений, 15 отелей, 20 туров, 60 выездов, 30 клиентов, 50
броней в разных статусах.
Данные PostgreSQL хранятся в Docker volume и переживают перезапуск
контейнеров.
Резервная копия: команда pg_dump и инструкция восстановления в README.

### 9.5. Производительность

Списки — только с пагинацией (по умолчанию 20, максимум 100 записей);
OrderBy всегда перед Skip / Take .
Фильтры применяются на IQueryable до ToListAsync() — фильтрация идёт
в БД, а не в памяти.
Чтение — с AsNoTracking() и проекцией в DTO через Select (или ProjectTo
AutoMapper), без лишних Include .
Ответ на обычный запрос — до 500 мс при базе в 10 000 броней.
PLINQ для запросов к БД не используется.

### 9.6. Качество кода

Для каждой сущности — 4 DTO: CreateXDto (POST), UpdateXDto (PUT), XDto
(GET по id), XListItemDto (списки). Простая валидация — атрибутами
[Required] , [MaxLength] , [Range] на DTO.
Маппинг — только через профили AutoMapper ( TourProfile ,
BookingProfile …).
Контроллеры тонкие: вызвали сервис — вернули ответ. У каждого сервиса
— интерфейс.
Все операции с БД асинхронные ( async / await ) и принимают
CancellationToken .
Git: ветка main + ветка на каждую задачу, понятные сообщения коммитов.
Код лежит на GitHub с первого дня — оттуда он попадает на сервер.
README: описание, запуск одной командой, тестовые логины, ссылка на
работающий сайт.

## 10. Проверка и критерии приёмки

Проект считается готовым, когда все пункты чек-листа 10.2 выполняются на
развёрнутом сервере через Swagger.

### 10.1. Как проверяем

Где Чем Что смотрим
Локально docker compose up --build +
Swagger или TravelAgency.http
Весь сценарий 10.2
Где Чем Что смотрим
Логи docker compose logs -f api Уровни логов, нет
секретов и личных данных
Почта Mailtrap или smtp4dev Письма о бронях и сбросе
пароля
Сервер https://<домен>/swagger Сценарий 10.2 на реальном
адресе с HTTPS
Автотесты (по
желанию)
xUnit PriceCalculator (пример 5.4,
скидки, округление),
штрафы на границах 30 / 15
/ 7 дней

### 10.2. Чек-лист приёмки

На чистом компьютере docker compose up --build поднимает api и database,
миграции и демо-данные применяются сами.
Swagger открывается, все методы — под /api/v1 .
Регистрация клиента и вход работают; токен из входа вставляется в
Authorize.
Без токена — 401; Manager вызывает метод Admin — 403; клиент открывает
чужую бронь — 404.
5 неверных паролей подряд блокируют вход на 15 минут.
«Забыли пароль»: письмо приходит, новый пароль работает, старый — нет.
Все ответы — в формате GenericResponse; списки — с pageNumber, totalPages;
несколько фильтров работают вместе.
Повторный запрос справочника идёт из кэша (видно в логах), после
изменения — новые данные.
Калькулятор на данных из 5.4 возвращает ровно 1 510 227 ₸ с такой же
разбивкой.
Бронь уменьшает свободные места; бронь сверх мест — 409 с понятным
сообщением.
Оплата 30% → Confirmed, доплата до 100% → Paid; переплата отклоняется.
Неоплаченная бронь становится Expired, места возвращаются (для
проверки срок уменьшается в настройках).
Отмена за 20 дней до выезда считает штраф 25% и верный возврат.
Отмена выезда отменяет все его брони без штрафа, клиентам уходят
письма.
Quartz-задачи срабатывают (для проверки cron меняется на «каждую
минуту»).
Отчёты раздела 4.8 дают верные цифры на демо-данных.
История статусов брони показывает каждый переход с автором и временем.
В логах нет паролей, токенов, паспортов и телефонов.
https://<домен>/swagger открывается с замком; после docker compose
restart данные на месте (volume).
README позволяет запустить и развернуть проект без подсказок автора.

## 11. Этапы разработки и деплой

Этапы идут в порядке лекций курса. После каждого — работающий результат и
коммит в Git; к следующему этапу переходить, только когда предыдущий
работает.

### 11.1. Этапы

1. Подготовка. Репозиторий на GitHub, solution из 4 проектов, .gitignore ,
PostgreSQL в Docker.
Результат: пустой API запускается, Swagger открывается.
2. Сущности и база (EF Core Basics, Entity Relationships, EF Configurations). 14
сущностей из раздела 3, конфигурации Fluent API, первая миграция, демо-
данные.
Результат: таблицы с данными видны в pgAdmin или DBeaver.
3. DTO, AutoMapper, GenericResponse, DI (DTO, AutoMapper, Generic Response,
Dependency Injection). Классы ответа, профили маппинга, интерфейсы
сервисов, регистрация в Program.cs .
4. Middleware и логи (Middleware, Logging). ExceptionHandlingMiddleware ,
RequestLoggingMiddleware , ILogger<T> в сервисах.
5. Справочники и клиенты (LINQ). CRUD, фильтры, пагинация через
PagedResponse .
6. Туры и выезды. CRUD, каталог с TourFilter , карточка тура.
7. Расчёт стоимости. PriceCalculator и /pricing/calculate .
Результат: пример 5.4 даёт 1 510 227 ₸.
8. Бронирование и оплаты. Резерв мест, туристы, оплаты, статусы, отмена со
штрафом, история; отчёты (Joining in LINQ).
9. Вход и права (Authentication, Identity, Extended Identity, Role-Based
Authorization). Identity, JWT, роли и политика, [Authorize] на контроллерах,
сброс пароля по email.
Результат: в Swagger можно войти под каждой ролью, чужие методы
закрыты.
10. Фоновые задачи (Background Tasks). BookingExpirationService ,
EmailSenderService , Quartz-задачи.
11. Кэш (Caching). IMemoryCache для справочников и описаний туров со сбросом
при изменении.
12. CORS и версии (CORS & API Versioning). Политика Frontend , Asp.Versioning ,
адреса /api/v1 .
13. Docker (Docker Basics, Dockerizing, Docker Compose). Dockerfile, .dockerignore ,
docker-compose.yml (11.2).
Результат: docker compose up --build поднимает весь проект.
14. Деплой (DevOps, Deploying). Сервер, Nginx, домен, HTTPS (11.3), README со
скриншотами, прохождение чек-листа 10.2.
Результат: рабочий проект по адресу https://<домен>/swagger .

### 11.2. Docker

Dockerfile — multi-stage: тяжёлый образ SDK собирает проект, лёгкий runtime его
запускает.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish src/TravelAgency.WebApi -c Release -o /app
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
EXPOSE 8080
ENTRYPOINT ["dotnet", "TravelAgency.WebApi.dll"]
docker-compose.yml — два сервиса в одной сети; API находит базу по имени
сервиса database и стартует только когда база готова. Секреты берутся из
файла .env .
services:
database:
image: postgres:19
environment:
POSTGRES_DB: travelagency
POSTGRES_USER: postgres
POSTGRES_PASSWORD: ${DB_PASSWORD}
volumes:
- pgdata:/var/lib/postgresql
healthcheck:
test: ["CMD-SHELL", "pg_isready -U postgres"]
interval: 5s
retries: 10
api:
build:
context: .
dockerfile: src/TravelAgency.WebApi/Dockerfile
ports:
- "5000:8080"
environment:
ConnectionStrings__DefaultConnection:
"Host=database;Port=5432;Database=travelagency;Username=postgres;Password=${D
B_PASSWORD}"
Jwt__Key: ${JWT_KEY}
Smtp__Password: ${SMTP_PASSWORD}
depends_on:
database:
condition: service_healthy
volumes:
pgdata:
Важно для PostgreSQL 18 и новее: volume монтируется в /var/lib/postgresql , а
не в /var/lib/postgresql/data , как в старых примерах — иначе контейнер базы
не запустится. Локальный PostgreSQL без Docker тоже подходит: тогда в строке
подключения Host=localhost .

### 11.3. Деплой на сервер

1. Арендовать VPS на Ubuntu и подключиться по SSH.
2. Установить Docker: sudo apt update , sudo apt install docker.io docker-
compose .
3. Забрать код: git clone <репозиторий> , создать .env с настоящими
секретами.
4. Запустить: docker compose up -d --build , проверить docker compose ps .
5. Настроить Nginx как reverse proxy: listen 80 , server_name <домен> ,
proxy_pass http://localhost:5000 + заголовки proxy_set_header (файл
deploy/nginx.conf ).
6. В DNS домена добавить A-запись на IP сервера.
7. Включить HTTPS: sudo certbot --nginx -d <домен> (сертификат
продлевается автоматически).
8. Обновление: git pull и снова docker compose up -d --build .
Упрощённый вариант без VPS — Railway: подключить GitHub-репозиторий,
добавить PostgreSQL, задать переменные окружения; Railway сам соберёт
Dockerfile и выдаст адрес с HTTPS.

### 11.4. По желанию (не входит в обязательную часть)

Веб-интерфейс на React (раздел 8.2).
Вход через Google (OAuth 2.0, Client ID и Secret — в переменных окружения).
Redis вместо IMemoryCache.
PDF-ваучер и квитанция, выгрузка отчётов в Excel.
Автотесты xUnit и сборка в GitHub Actions при каждом push.
Онлайн-оплата картой, отзывы о турах, казахский язык сообщений.

## 12. Расширение для Таджикистана

Система дополняется тремя направлениями, которых сейчас нет на рынке
Таджикистана: онлайн-каталог недорогих туров выходного дня для жителей
страны с ценой в сомони, маркетплейс гостевых домов (в первую очередь на
Памире) и английская версия для иностранцев с местными ценами. Всё
строится на тех же технологиях и правилах, что и разделы 1–11: новые сущности,
сервисы и роль, из новых библиотек — только PhoneNumbers для проверки
телефонов.

### 12.1. Что добавляется

Расширение состоит из 4 модулей и продолжает нумерацию требований: ФТ-11
… ФТ-14. Обязательная часть использует только темы лекций; всё остальное —
по желанию, как в разделе 1.4.
Модуль Для кого Что даёт Объём
Партнёры
(ФТ-11)
Гиды, местные
турфирмы,
хозяева гостевых
домов
Свой кабинет:
добавляют туры и
дома, видят брони и
свою выплату
Обязательно
Модуль Для кого Что даёт Объём
Внутренние
туры (ФТ-12)
Жители Душанбе,
Худжанда и
других городов
Туры выходного дня
на Искандеркуль,
Варзоб, Семь озёр,
Памир с ценой в
сомони и онлайн-
бронью
Обязательно
Гостевые
дома (ФТ-13)
Туристы, едущие
на Памир и в горы
Каталог гостевых
домов и homestay,
календарь свободных
комнат, бронь по
ночам
Обязательно
Английская
версия (ФТ-14)
Иностранные
туристы
Названия и описания
на английском,
ориентировочные
цены в долларах,
рублях и евро
Обязательно:
контент на 3
языках
(таджикский,
русский,
английский). По
желанию: курс
валют из
Нацбанка
Отзывы и
рейтинг
Все Оценка 1–5 и текст
после завершённой
поездки
По желанию
Онлайн-
оплата
картой
Клиенты Оплата брони на
сайте вместо офиса
По желанию
Таджикистан задаётся в настройках как «домашняя страна» (раздел 12.7). Тур
считается внутренним, если его направление находится в домашней стране:
отдельного признака в таблице не нужно.

### 12.2. Роль Partner

К ролям из 1.2 добавляется четвёртая — Partner. Это местный поставщик услуг,
который сам ведёт свои туры или гостевые дома, а агентство продаёт их и
берёт комиссию.
Роль Кто это Что может
Partner Гид, местная турфирма или
хозяин гостевого дома
Регистрируется как партнёр, после
одобрения Admin добавляет свои
туры, выезды, гостевые дома и
комнаты, закрывает даты в
календаре, видит брони на свои
объекты, отчёт по продажам и
выплатам
Анкета партнёра проходит статусы Pending → Approved → Blocked. Пока статус
Pending, партнёр может заполнять профиль и черновики, но его туры и дома не
видны в каталоге.
1. ФТ-11.1. Регистрация партнёра: POST /auth/register-partner создаёт
пользователя с ролью Partner и карточку в Partners со статусом Pending. Admin
получает письмо о новой заявке.
2. ФТ-11.2. Admin одобряет или блокирует партнёра и задаёт ему процент
комиссии (по умолчанию из настроек, раздел 12.6).
3. ФТ-11.3. Партнёр видит и меняет только свои объекты: PartnerId берётся из
токена, а не из запроса. Чужой тур или дом — 404, как чужая бронь у
клиента.
4. ФТ-11.4. Новый тур или гостевой дом партнёра попадает в каталог только
после одобрения Admin (поле ModerationStatus: Pending, Approved, Rejected с
причиной).
5. ФТ-11.5. Партнёр видит брони на свои объекты с ФИО и телефоном туристов,
но без паспортных данных. Паспорта видят только сотрудники агентства и
сам клиент (правило 9.1 сохраняется).
6. ФТ-11.6. Заблокированный партнёр не может войти; его объекты скрываются
из каталога, а уже оплаченные брони обслуживает агентство.
7. ФТ-11.7. Политика ApprovedPartnerOnly (роль Partner + claim PartnerStatus =
Approved) закрывает методы добавления объектов — второй пример claims-
based авторизации рядом с ActiveStaffOnly.

### 12.3. Изменения модели данных

К 14 таблицам раздела 3 добавляются 7 новых, а часть существующих получает
новые поля. Правила раздела 3 действуют и здесь: ключи Guid, суммы
decimal(12,2), конфигурация через Fluent API, перечисления строкой.
Новые таблицы
Таблица Поля Правила
Partners Id, UserId, Type (Guide /
TourOperator /
GuesthouseOwner),
CompanyName, Phone,
DestinationId (основной
регион), CommissionPercent,
Status (Pending / Approved /
Blocked), PayoutDetails,
CreatedAt
Один-к-одному с AppUser.
CommissionPercent от 0 до 30.
Phone уникален
Guesthouses Id, PartnerId, DestinationId,
Name, NameEn, Description,
DescriptionEn, Address, Phone,
ImageUrl, BreakfastIncluded,
ModerationStatus, IsActive,
CreatedAt
Направление — только в
домашней стране
GuesthouseRooms Id, GuesthouseId, Name,
NameEn, Capacity, Quantity,
PricePerNight, IsActive
Capacity 1–10 мест; Quantity —
сколько таких одинаковых
комнат; PricePerNight > 0, за
комнату
RoomNights Id, RoomId, Date, BookedCount,
BlockedCount
Уникальна пара (RoomId,
Date). CHECK: BookedCount +
BlockedCount <= Quantity
комнаты. Строка создаётся
при первой брони или
блокировке даты
GuesthouseBookings Id, Number (GH-ГГГГ-000123),
ClientId, RoomId, CheckIn,
CheckOut, Nights,
RoomsCount, GuestsCount,
PricePerNight, TotalAmount,
PaidAmount, PenaltyAmount,
CommissionAmount,
PartnerAmount, Status,
ExpiresAt, CreatedAt,
CancelledAt, CancelReason
CheckOut > CheckIn;
GuestsCount <= Capacity ×
RoomsCount. Цена
фиксируется в момент
брони. Статусы — те же 6,
что у Bookings
Таблица Поля Правила
PartnerPayouts Id, PartnerId, PeriodFrom,
PeriodTo, BookingsCount,
GrossAmount,
CommissionAmount,
PayoutAmount, Status (Pending
/ Paid), PaidAt, UserId
Уникальна тройка (PartnerId,
PeriodFrom, PeriodTo)
Оплаты и история статусов броней гостевых домов хранятся в тех же Payments
и BookingStatusHistory: в обе таблицы добавляется необязательное поле
GuesthouseBookingId, и в каждой строке заполнено ровно одно из BookingId и
GuesthouseBookingId (CHECK-ограничение).
Новые поля в существующих таблицах
Таблица Новые поля Зачем
Tours PartnerId (Guid?), TitleEn,
DescriptionEn, IncludedEn,
MeetingPoint, MinParticipants,
ModerationStatus
Пустой PartnerId —
собственный тур агентства.
HotelId становится
необязательным: у тура
выходного дня отеля может не
быть. TourType дополняется
значениями Weekend, Trekking,
JeepTour
Destinations,
Hotels
NameEn, DescriptionEn Английская версия
Bookings CommissionAmount,
PartnerAmount
Доля агентства и партнёра;
для собственного тура
агентства CommissionAmount =
TotalAmount, PartnerAmount = 0
Bookings MealPlanId становится
необязательным
У тура выходного дня питание
может входить в цену или не
предлагаться
Диапазон Tours.Nights расширяется до 0–30: 0 ночей — однодневная поездка,
EndDate = StartDate.
Валюты и телефоны
Таблица Поля Правила
Currencies
(новая)
Code (ключ, ISO 4217: TJS, USD,
RUB, EUR), Name, Symbol,
RateToTjs, UpdatedAt, UpdatedBy
RateToTjs > 0 — сколько сомони
за 1 единицу валюты; для TJS
всегда 1
Tours BasePriceCurrency По умолчанию TJS; для
зарубежных туров — валюта
туроператора
Bookings BasePriceOriginal,
BasePriceCurrency, ExchangeRate
Курс фиксируется в момент
брони; все суммы брони — в
сомони
Clients PreferredLanguage,
DisplayCurrency
Язык писем и валюта показа
Clients,
Partners
Phone string(20) Хранится в формате E.164,
уникален после
нормализации (ФТ-14.8)

### 12.4. Внутренние туры выходного дня

Внутренние туры — это обычные Tours и TourDepartures из раздела 3.4 с
направлением в домашней стране. Их продают жителям страны: короткие
поездки на 0–3 ночи, цена в сомони, бронь и предоплата онлайн или в офисе.
Отличия от зарубежных туров описаны ниже.
1. ФТ-12.1. Внутренний тур может создать Manager (тур агентства) или
одобренный Partner (свой тур). Тур партнёра проходит модерацию (ФТ-11.4).
2. ФТ-12.2. В каталоге (ФТ-4.3) фильтр TourFilter получает поля: Domestic (только
внутренние), Weekend (выезды на ближайшие выходные: пятница–
воскресенье), PartnerId, язык гида.
3. ФТ-12.3. Если у тура нет отеля, RoomTypeId в брони пустой и k_room = 1.00. Если
у тура нет вариантов питания, MealPlanId пустой и Meal = 0. Остальная
формула раздела 5 не меняется: дети платят 70%, младенцы — бесплатно.
4. ФТ-12.4. Бронировать внутренний выезд можно до начала за 1 день и больше
(а не за 3, как в 6.1). Значение — в настройках:
Booking:DomesticMinDaysBeforeStart.
5. ФТ-12.5. Минимальная группа: у тура есть MinParticipants. Если за 2 дня до
выезда забронировано меньше мест, DepartureStatusJob отменяет выезд по
сценарию ФТ-4.6: все брони → Cancelled без штрафа, полный возврат, письма
клиентам и партнёру.
6. ФТ-12.6. Штрафы для внутренних туров короче, чем в 6.2, потому что и сами
поездки короткие:
Дней до выезда Штраф
3 и больше 0%
1–2 50%
меньше 1 (в день выезда) 100%
Таблица хранится в appsettings.json (секция Penalties:Domestic), как проценты
скидок в 5.3.
7. ФТ-12.7. Место сбора (MeetingPoint) и телефон гида приходят клиенту в
письме после перехода брони в Paid, а не раньше.
8. ФТ-12.8. Скидки раздела 5.3 действуют и для внутренних туров. Раннее
бронирование для них — за 14 дней и больше (настройка
Pricing:DomesticEarlyBookingDays), потому что за 60 дней тур выходного дня
никто не покупает.

### 12.5. Гостевые дома

Гостевой дом — объект партнёра с несколькими типами комнат. Клиент
бронирует комнаты на даты заезда и выезда, система следит, чтобы на каждую
ночь не продать больше комнат, чем есть. Цена за комнату за ночь, без
сезонных коэффициентов и формулы раздела 5.
1. ФТ-13.1. Партнёр типа GuesthouseOwner добавляет гостевой дом и комнаты
(название и описание на русском и английском, фото, вместимость,
количество, цена за ночь, завтрак включён или нет). Дом попадает в каталог
после одобрения Admin.
2. ФТ-13.2. Каталог гостевых домов без входа ([AllowAnonymous]) с фильтром
GuesthouseFilter: направление, даты заезда и выезда, число гостей, цена за
ночь от–до, завтрак, только со свободными комнатами. Пагинация —
PagedResponse, как в 7.1.
3. ФТ-13.3. Карточка дома: описание, фото, комнаты, цена, свободные комнаты
на выбранные даты, телефон партнёра показывается только после оплаты
брони.
4. ФТ-13.4. Стоимость: Total = PricePerNight × Nights × RoomsCount. Скидок нет,
кроме ручной скидки менеджера до 10% (как в ФТ-6.3). Округление до
целого сомони, тип decimal.
5. ФТ-13.5. Резерв комнат делается в одной транзакции: для каждой ночи от
CheckIn до CheckOut − 1 выполняется ExecuteUpdateAsync с условием
BookedCount + BlockedCount + RoomsCount <= Quantity (недостающие строки
RoomNights создаются заранее). Если хоть одна ночь обновила 0 строк —
транзакция откатывается, ответ 409 «Нет свободных комнат на выбранные
даты».
6. ФТ-13.6. Партнёр может закрыть даты (ремонт, свои гости): BlockedCount
увеличивается тем же атомарным способом. Закрыть дату, на которую уже
есть брони, сверх свободного остатка нельзя — 409.
7. ФТ-13.7. Статусы, предоплата 30%, срок ExpiresAt и фоновое истечение — как
у туров (раздел 6), но ExpiresAt = CreatedAt + 24 часа: комнаты в сезон нельзя
долго держать без оплаты. При Cancelled и Expired комнаты возвращаются
(BookedCount уменьшается).
8. ФТ-13.8. Штраф при отмене гостевого дома:
Дней до заезда Штраф
7 и больше 0%
2–6 30% (примерно стоимость первой ночи)
меньше 2 100%
9. ФТ-13.9. После CheckOut оплаченная бронь становится Completed задачей
BookingCompletionJob (её запрос расширяется на GuesthouseBookings).
10. ФТ-13.10. Партнёр видит календарь загрузки своих комнат на 60 дней
вперёд: по каждой ночи занято, закрыто, свободно.

### 12.6. Комиссия и выплаты партнёрам

Клиент всегда платит агентству; агентство оставляет себе комиссию и раз в
месяц выплачивает партнёру остаток. Комиссия по умолчанию — 10%
(настройка Pricing:DefaultCommissionPercent); Admin может задать партнёру свой
процент от 0 до 30.
Commission = round(Total × CommissionPercent)
PartnerAmount = Total − Commission
Процент копируется в бронь в момент оформления, как и цены (правило 3.6).
Изменение процента партнёра старые брони не меняет.
При отмене партнёр получает долю от штрафа по той же формуле:
Commission = round(Penalty × CommissionPercent). Если выезд или бронь
отменил сам партнёр, он не получает ничего, а клиенту возвращается всё.
Выплата считается только по броням в статусе Completed и по штрафам
отменённых броней: деньги за будущие поездки партнёру не передаются.
Новая Quartz-задача PartnerPayoutJob (cron 0 0 3 1 * ? , 1-го числа в 03:00)
создаёт PartnerPayouts со статусом Pending за прошлый месяц. Admin
переводит деньги вне системы и отмечает выплату Paid; партнёр получает
письмо.
Для собственных туров агентства (PartnerId пустой) вся сумма остаётся
агентству, выплат нет.
Пример 1. Тур выходного дня. Тур партнёра «Искандеркуль, 1 ночь», BasePrice
450 сомони (транспорт, гид, ночлег и питание), k_season = 1.00, без отеля и
выбора питания. Едут 2 взрослых и ребёнок 7 лет, бронь за 10 дней до выезда,
комиссия 10%.
Строка Расчёт Сумма,
сомони
P 2 + 0.7 × 1 2.7
Тур 450 × 1.00 × 1.00 × 2.7 1 215
Скидка до выезда 10 дней < 14, раннее
бронирование не срабатывает
0
Итого к оплате предоплата 100%, так как до выезда < 14
дней
1 215
Комиссия
агентства
1 215 × 0.10 = 121.5 → округление
AwayFromZero
122
Партнёру 1 215 − 122 1 093
Пример 2. Гостевой дом. Комната на 2 гостей, 250 сомони за ночь, 3 ночи, 1
комната, комиссия 10%: Total = 250 × 3 × 1 = 750, предоплата 30% = 225, комиссия
75, партнёру 675.
Цены в примерах — демонстрационные. Оба примера, как и пример 5.4, служат
контрольными проверками: пример 1 проверяет округление ровно на половине
(121.5 → 122).

### 12.7. Английская версия, валюта и настройки страны

Страна, валюты, страна телефона по умолчанию и языки не зашиваются в код, а
читаются из секции Localization в appsettings.json через
IOptions<LocalizationOptions>. Так один и тот же проект работает и с тенге (как в
разделах 1–11), и с сомони.
Настройка Значение для
Таджикистана
Где используется
HomeCountry Таджикистан Внутренние туры, гостевые дома
BaseCurrency TJS (сомони) Все расчёты, оплаты, штрафы,
комиссии, отчёты
DisplayCurrencies USD, RUB, EUR Ориентировочные цены рядом с
ценой в сомони
DefaultPhoneRegion TJ (+992) Номер без кода страны считается
таджикским
TimeZone Asia/Dushanbe (UTC+5) Расписание фоновых задач, даты
в письмах
SupportedLanguages ru (по умолчанию), en Язык ответа API
1. ФТ-14.1. Язык ответа берётся из заголовка Accept-Language через встроенный
middleware UseRequestLocalization (стоит в конвейере 2.4 после логирования и
до UseRouting). Неизвестный язык — русский.
2. ФТ-14.2. При tg или en в DTO каталога, карточек тура, направления, отеля и
гостевого дома поля Title, Name, Description, Included заполняются из *En. У
каждого поля *En есть пара *Tg (TitleTg, NameTg, DescriptionTg, IncludedTg,
AboutTg), при tg берётся она. Поля *Tg и *En необязательны: если перевода
нет — отдаётся русский текст. Выбор языка — в Select-проекции, на стороне
БД.
3. ФТ-14.3. Ключи кэша из 9.3 получают суффикс языка: tour:{id}:ru , tour:
{id}:en , destinations:all:en . Для таджикского — суффикс :tg. При
изменении удаляются ключи всех трёх языков.
4. ФТ-14.4. Основная валюта — сомони. В ней считаются цены, брони, оплаты,
штрафы, комиссия и отчёты, и только в ней принимаются оплаты. В
Таджикистане приём оплаты в иностранной валюте требует разрешения
Национального банка (Инструкция НБТ № 168), поэтому система такой
возможности не даёт.
5. ФТ-14.5. Ориентировочные цены. В ответах каталога, карточек и
калькулятора есть поле approxPrices — цена в USD, RUB и EUR, округлённая
до целого, с пометкой «≈». Курсы хранятся в таблице Currencies; Admin
обновляет их через PUT /currencies/{code}/rate , список GET /currencies
доступен всем и отдаётся из кэша. Клиент выбирает валюту показа в
профиле (DisplayCurrency); по умолчанию при tg и ru — TJS, при en — USD.
Язык и валюта показа выбираются независимо: клиент может читать по-
русски и видеть цены в рублях.
6. ФТ-14.6. Зарубежные туры в валюте туроператора. У тура есть
BasePriceCurrency (по умолчанию TJS). PriceCalculator сначала переводит
BasePrice в сомони по текущему курсу, затем считает по формуле раздела 5.
Курс и исходная цена сохраняются в брони (ExchangeRate, BasePriceOriginal) и
больше не меняются — как все цены по правилу 3.6. Если курс старше 48
часов (настройка Currency:MaxRateAgeHours), расчёт всё равно идёт по
последнему курсу, в лог пишется Warning, а Admin получает письмо: клиент
не должен получать ошибку из-за забытого курса.
7. ФТ-14.7. Письма клиенту отправляются на языке его аккаунта: в Clients
добавляется поле PreferredLanguage (tg / ru / en), оно заполняется при
регистрации из Accept-Language.
8. ФТ-14.8. Телефоны любой страны. Номер принимается в любом виде — с
пробелами, скобками и дефисами; номер без кода страны считается
таджикским (+992). Перед сохранением его проверяет библиотека
libphonenumber-csharp (NuGet-пакет PhoneNumbers): правильная ли длина и
существует ли такой номер для своей страны. Номер хранится в формате
E.164 (+992901234567), в ответах отдаётся в читаемом виде (+992 90 123 4567).
Неверный номер — 400 с понятным сообщением, например «Проверьте
номер: для Таджикистана нужно 9 цифр после +992». Уникальность
Clients.Phone и Partners.Phone проверяется по нормализованному номеру. Это
правило заменяет формат +7XXXXXXXXXX из 3.3: принимаются номера
таджиков, работающих в России (+7), соседей (+998, +996) и иностранцев.
По желанию: перевод сообщений об ошибках через файлы ресурсов (.resx);
ежедневная загрузка курсов USD, RUB и EUR от Национального банка
Таджикистана Quartz-задачей вместо ручного ввода.

### 12.8. Новые адреса API и отчёты

Адреса дополняют таблицу 7.2 и следуют её правилам: префикс /api/v1, ответ
GenericResponse или PagedResponse. Роли: A — Admin, M — Manager, C — Client, P —
Partner (одобренный), — — без входа.
Метод Адрес Роль Что делает
POST /auth/register-partner — Регистрация партнёра
со статусом Pending
Метод Адрес Роль Что делает
GET /partners A Список партнёров с
фильтром по статусу и
типу
PATCH /partners/{id}/status A Одобрить /
заблокировать, процент
комиссии
GET, PUT /partners/me P Свой профиль
GET /partners/me/tours,
/partners/me/guesthouses
P Свои объекты со
статусом модерации
GET /partners/me/bookings P Брони на свои туры и
дома (без паспортов)
GET /partners/me/payouts P Свои выплаты
POST, PUT /tours, /tours/{id}/departures M, P Партнёр создаёт только
свои туры (PartnerId из
токена)
PATCH /tours/{id}/moderation,
/guesthouses/{id}/moderation
A Одобрить или
отклонить с причиной
GET /guesthouses — Каталог:
GuesthouseFilter +
пагинация
GET /guesthouses/{id}?
checkIn=&checkOut=
— Карточка со
свободными комнатами
на даты
POST, PUT,
DELETE
/guesthouses,
/guesthouses/{id}/rooms
P Свои дома и комнаты
GET /guesthouses/{id}/calendar?
from=&to=
P, M Загрузка по ночам
PUT /rooms/{id}/blocked-dates P Закрыть или открыть
даты
POST /guesthouse-bookings M, C Создать бронь
гостевого дома (клиент
— только на себя)
GET /guesthouse-bookings,
/guesthouse-bookings/my
M / C Список с фильтром /
свои брони
Метод Адрес Роль Что делает
POST /guesthouse-
bookings/{id}/payments
M Внести оплату
POST /guesthouse-bookings/{id}/cancel M, C
(своя)
Отмена со штрафом из
ФТ-13.8
GET /payouts A Выплаты партнёрам за
период
PATCH /payouts/{id}/paid A Отметить выплату
выполненной
PUT /currencies/{code}/rate A Курс валюты к сомони
(USD, RUB, EUR)
Новые отчёты (правила 4.8: LINQ на стороне БД, без загрузки всех строк в
память):
1. ФТ-8.6. Партнёры за период: число броней, выручка, комиссия агентства, к
выплате (left join: партнёр без продаж тоже в отчёте). Адрес
/reports/partners , роль A.
2. ФТ-8.7. Загрузка гостевых домов: доля занятых комнато-ночей за период по
каждому дому и направлению. Адрес /reports/guesthouse-occupancy , роль
M.
3. ФТ-8.8. Внутренний и выездной туризм: выручка и число туристов по
месяцам, раздельно для домашней страны и заграницы, и доля
иностранных клиентов (PreferredLanguage = en). Адрес /reports/domestic ,
роль A.

### 12.9. Демо-данные, этапы и приёмка

Демо-данные дополняют набор из 9.4: страна Таджикистан и 8 направлений
(Душанбе, Варзоб, Искандеркуль, Семь озёр, Пенджикент, Худжанд, Хорог,
Мургаб) на таджикском, русском и английском; 1 пользователь-партнёр для
входа и ещё 5 партнёров (2 гида, 1 турфирма, 3 хозяина гостевых домов, один в статусе
Pending); 10 туров выходного дня с 30 выездами; 8 гостевых домов (из них 5 на
Памире) с 20 типами комнат; 30 броней гостевых домов в разных статусах; 1
выплата Pending и 1 Paid. Цены — демонстрационные, в сомони.
Этапы. Три новых этапа идут после этапа 12 (CORS и версии) и до этапа 13
(Docker), чтобы в контейнер и на сервер попал уже полный проект.
1. Этап 12.1. Партнёры и внутренние туры. Роль Partner, политика
ApprovedPartnerOnly, модерация, новые поля Tours, фильтры Domestic и
Weekend, штрафы и минимальная группа. Результат: партнёр добавляет тур,
Admin одобряет, клиент бронирует; пример 1 из 12.6 даёт 1 215 / 122 / 1 093.
2. Этап 12.2. Гостевые дома. Таблицы Guesthouses, GuesthouseRooms,
RoomNights, GuesthouseBookings; каталог, календарь, атомарный резерв,
оплаты, отмена; фоновые задачи расширяются на новые брони. Результат:
два одновременных запроса на последнюю комнату — один 201, другой 409.
3. Этап 12.3. Комиссия, выплаты и английская версия. CommissionAmount и
PartnerAmount, PartnerPayoutJob, отчёты ФТ-8.6–8.8, секция Localization, Accept-
Language, поля *En, таблица Currencies, approxPrices, курс в брони, проверка
телефонов через PhoneNumbers. Результат: запрос каталога с Accept-
Language: en отдаёт английские названия и ориентировочные цены в USD,
RUB и EUR.
Дополнение к чек-листу 10.2
Партнёр в статусе Pending не может опубликовать тур — 403; после
одобрения — может.
Партнёр открывает чужой тур или дом — 404; в его бронях нет паспортных
данных.
Тур и дом на модерации не видны в каталоге.
Фильтр Weekend показывает только выезды на ближайшие выходные.
Пример 1 из 12.6 даёт ровно 1 215 сомони, комиссию 122 и выплату 1 093;
пример 2 — 750 / 75 / 675.
Выезд с недобором до MinParticipants отменяется за 2 дня, деньги
возвращаются, письма уходят.
Бронь гостевого дома сверх свободных комнат хотя бы на одну ночь — 409,
ни одна ночь не списана.
Неоплаченная бронь гостевого дома через 24 часа становится Expired,
комнаты возвращаются.
PartnerPayoutJob создаёт выплаты только по Completed-броням и штрафам
(для проверки cron меняется на «каждую минуту»).
Accept-Language: tg отдаёт таджикские названия, en — английские, без
перевода — русские; повторный запрос идёт из кэша по ключу с языком.
Телефон любой страны (+992, +7, +998, +49…) принимается в любом виде,
номер без кода считается таджикским; «+992 90 123-45-67» и «+992901234567»
— один и тот же номер, второй клиент с ним получает 400; несуществующий
номер — 400 с понятным сообщением.
Зарубежный тур с ценой в USD бронируется в сомони по текущему курсу;
после смены курса сумма старой брони не меняется. В каталоге есть
ориентировочные цены в USD, RUB и EUR.

## 13. Доработки для фронтенда и утверждённого дизайна

Сайт делается только для компьютера (версий для телефона и планшета и PWA
в этом объёме нет). Утверждённый дизайн (эталон design-stitch/Home-Desktop.html,
ТЗ фронтенда, раздел 11) требует от backend 13 доработок. Их делают до этапа
фронтенда, которому они нужны; подробности — в ТЗ фронтенда, разделы 9 и 11.3.

| № | Что сделать в backend | Зачем |
|---|---|---|
| Б-1 | POST /uploads: JPEG, PNG, WebP, HEIC до 10 МБ, роли Manager, Partner, Admin; варианты 400, 800 и 1600 px в WebP в Docker volume | Фото туров и домов с компьютера |
| Б-2 | Таблица Photos (OwnerType, OwnerId, Url, SortOrder) вместо одного ImageUrl | Галерея на карточках |
| Б-3 | GET /bookings/{id}/cancel-preview и /guesthouse-bookings/{id}/cancel-preview: дни до выезда, штраф, возврат | Человек видит суммы до отмены |
| Б-4 | PUT /auth/me (ФИО, телефон, PreferredLanguage, DisplayCurrency) и POST /auth/change-password | Профиль клиента и партнёра |
| Б-5 | GET /dashboard/staff и GET /partners/me/dashboard | Один лёгкий запрос счётчиков |
| Б-6 | GET /settings/public: телефон, WhatsApp, Telegram, email, адрес, часы работы | Кнопки «Позвонить» и WhatsApp, подвал |
| Б-7 | SortBy (price, date, popularity) в TourFilter и GuesthouseFilter | Сортировка в БД вместе с пагинацией |
| Б-8 | Latitude и Longitude места сбора и гостевого дома (необязательные) | Ссылка «На карте» |
| Б-9 | GET /share/tours/{id} и /share/stays/{id}: HTML с метатегами Open Graph | Превью ссылок в WhatsApp и Telegram |
| Б-10 | http://localhost:5173 в CORS-политике Frontend | Локальная разработка |
| Б-11 | Таблица TourRequests и POST /tour-requests без входа (имя, телефон, даты, пожелания, язык); список и статусы для менеджера | Форма «Свой маршрут по Памиру» на главной |
| Б-12 | Поля Partners: AvatarUrl, AboutRu, AboutTg, AboutEn; GET /partners/{id}/public без входа, без телефона и реквизитов | Аватар и имя гида и хозяина на карточках |
| Б-13 | Таджикский язык: tg в Accept-Language и PreferredLanguage, поля *Tg рядом с *En (ФТ-14.2), кэш с суффиксом :tg, письма на tg; DisplayCurrency по умолчанию: tg и ru — TJS, en — USD | Отдельные кнопки языка и валюты в шапке |

Проверка: на каждый пункт есть интеграционный тест; запрос каталога с
Accept-Language: tg отдаёт таджикские названия, а без перевода — русские.
