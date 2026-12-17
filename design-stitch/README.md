# Эталон дизайна TravelAgency (Google Stitch)

Home-Desktop.html — утверждённая главная страница сайта для компьютера, 1440 px (экран Э-1.1). Сайт делается только для компьютера: версий для телефона и планшета нет.

## Как пользоваться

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
