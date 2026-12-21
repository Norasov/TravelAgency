# Эталон дизайна TravelAgency (Google Stitch)

Home-Desktop.html — архивный вариант главной страницы для компьютера, 1440 px (экран Э-1.1). Сайт делается только для компьютера: версий для телефона и планшета нет.

## Текущий эталон

Lake-01.html — автономная копия 01_travelagency/code.html из архива Stitch (2). Встроенный CSS собран из классов и конфигурации самого макета с Tailwind 4.3.5. Вместо CDN используются локальные пакеты шрифтов из web/node_modules и восемь WebP из web/public/lake. Вместо шрифта Material Symbols в разметку встроены SVG из lucide-react. Значки работают без сети и не показывают служебные названия. Это статический эталон начального состояния, интерактивные вкладки макета не тестируются.

Тест web/e2e/reference.spec.ts открывает только этот HTML. При переносе сохраняйте соседство design-stitch и web. Проверяются стили заголовка и фона, декодирование восьми изображений и отсутствие сетевых запросов.

## Архивный вариант

- Откройте Home-Desktop.html в браузере с интернетом: Tailwind, шрифты и фото грузятся из сети.
- Токены дизайна — в блоке `<script id="tailwind-config">` внутри файла: цвета, скругления, отступы, шрифты, размеры текста, длительности переходов. Перенесите их в tailwind.config.ts проекта. Tailwind с CDN в проекте не используется.
- Разметку и классы берите как образец для React-компонентов: шапка, строка поиска, профиль высот, полосы разделов, карточки туров и домов, шаги, форма заявки, подвал.

## Что заменить при переносе

| В эталоне | В проекте |
| --- | --- |
| Tailwind CDN | Tailwind из npm, токены в tailwind.config.ts |
| Google Fonts по ссылке | @fontsource/unbounded и @fontsource/golos-text (cyrillic, cyrillic-ext, latin) |
| Spline Sans Mono в подписи «M41 · 1 250 км» | Golos Text с tabular-nums |
| Material Symbols (terrain, language, location_on, calendar_month, group, person, call) | lucide-react: Mountain, Globe, MapPin, CalendarDays, Users, User, Phone |
| Фото с lh3.googleusercontent.com | Фото из API (Б-1, Б-2); фото первого экрана — WebP до 300 КБ в public/ |
| Тексты и цены в карточках | Данные из API; тексты интерфейса — в tg.json, ru.json, en.json |

Остальные экраны собираются из тех же токенов и компонентов по разделу 11 ТЗ фронтенда. Кабинеты и панели сотрудников — на тёмных поверхностях dark-* из того же конфига.
