# bogemia.ua: главная страница без Next.js и Битрикса

Статическая копия главной страницы https://bogemia.ua/. Выглядит и работает как текущая, но:

- без рантайма Next.js: обычные HTML, CSS и JS, сборка на сервере не нужна;
- без виджета Битрикс24.

Подойдёт любой веб-сервер, который отдаёт файлы (nginx, Apache, Caddy, S3 + CDN).

Контент — снимок с живого сайта, сделанный в декабре 2026.

## Структура

```
public/            ← это и выкладывается на сервер (корень сайта)
  index.html
  favicon.ico
  assets/img/bogemia-opengraph.png   картинка для соцсетей (og:image)
  assets/home/
    css/site.css     стили сайта (Tailwind из оригинала) + Swiper
    css/home.css     несколько правил для статической версии
    js/app.js        вся логика страницы, чистый JS, без минификации
    js/trackers.js   пиксели и счётчики
    js/copy-source.js
    vendor/swiper-bundle.min.js   слайдеры (Swiper 11)
    fonts/           шрифты, раздаются со своего сервера
    img/             картинки в WebP в нескольких размерах (640/1080/1920)
build/             исходники и скрипты пересборки, на сервер НЕ выкладывать
README.md
```

## Как посмотреть локально

```sh
python3 -m http.server 8765 --directory public
# открыть http://127.0.0.1:8765/
```

Локально ссылки на другие страницы (`/catalog`, `/products/...`, `/blogs/...`) дают 404: таких страниц в папке нет. Капча в модальном окне «Залишити заявку» тоже не работает: ключ reCAPTCHA привязан к домену bogemia.ua.

## Что сохранено

| Что | Как сейчас |
|---|---|
| Вёрстка и адаптив (≥1024, ≥768, мобильная) | Совпадает с оригиналом. Высота страницы та же: 8555 px на десктопе, 9917 px на мобильном. |
| Меню «Каталог» (3 уровня), выпадающие пункты, бургер | Те же данные и ссылки |
| Слайдеры (главный, блог), карусель «Виробники» | Swiper, те же скорости и автопрокрутка |
| Фоновое видео Vimeo со звуком по кнопке | Загружается только при подходе к блоку |
| Поиск в шапке | Тот же API `back.bogemia.ua/wp-json/bogemia/v1/search-cutted` и `search-sub-cutted` |
| Формы заявок (блок консультации, модальное окно, всплывающее окно через 2 минуты) | Тот же API `.../contact`, тот же формат данных. Передаются UTM, gclid и данные GA, а также `meta_event_id`/`fbp`/`fbc` для Conversions API. |
| Маска телефона и тексты ошибок | Как в оригинале, включая его особенность: если номер начинается не с 0, первая цифра теряется. |
| Счётчики корзины и избранного | Читаются из `localStorage` (`cartItems`, `favourites`), как на остальных страницах сайта |
| Аналитика | Meta Pixel `2349532065512782`, GTM `GTM-MFCKS6N7`, Clarity `tq03zr3s12`, TikTok `D7FJHOJC77U288BM9G80`, Streamtele. Порядок и задержки загрузки те же. Те же события в dataLayer: `order-consultation`, `form_submit`, `click_phone`, `click_messenger`, `click_social`, `view_item_list`, `select_item`; Lead в пиксель. |
| SEO | title, description, canonical, Open Graph и Twitter, разметка JSON-LD. Весь текст есть в HTML и виден поисковикам без JS. |

## Что убрано и что отличается

- **Битрикс24** (онлайн-чат) убран полностью. Если чат нужен, подключите другой виджет в `assets/home/js/trackers.js`.
- **Корзина с товарами.** Кнопка корзины ведёт на `/order`, боковая панель корзины не открывается: она завязана на логику магазина, а её на главной нет. Пустая корзина и пустое избранное открывают те же окна, что и раньше.
- **Контент не подтягивается из WordPress.** Баннеры, категории, производители и статьи в слайдере блога зашиты в `index.html`. Чтобы обновить, правьте `index.html` или пересоберите (см. ниже). Поиск и формы работают с живым API.
- **Исправлена уязвимость в `copy-source.js`.** Скрипт, который при копировании текста добавляет ссылку на источник, вставлял адрес страницы в HTML без экранирования. Через подставную ссылку это давало DOM-XSS. Новая версия экранирует адрес и выделенный текст.
- **Картинки** перекодированы в WebP с `srcset`. Без `/_next/image` они отдаются напрямую. `index.html` стал меньше: 448 КБ вместо 720 КБ.

## Выкладка

Папку `public/` копировать как есть. Пути к файлам относительные, поэтому страница должна лежать в корне домена.

Пока остальные страницы живут на старом сервере, можно отдавать новую только для главной, а всё остальное проксировать на старый сервер. Пример для nginx:

```nginx
server {
    listen 443 ssl http2;
    server_name bogemia.ua;
    # ssl_certificate ...; ssl_certificate_key ...;

    root /var/www/bogemia-home/public;

    gzip on;
    gzip_types text/css application/javascript image/svg+xml;

    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;

    # Главная: новая статическая страница
    location = / {
        try_files /index.html =404;
        add_header Cache-Control "no-cache" always;
        add_header X-Content-Type-Options nosniff always;
        add_header Referrer-Policy strict-origin-when-cross-origin always;
    }
    location = /favicon.ico { expires 7d; }
    location = /assets/img/bogemia-opengraph.png { expires 7d; }

    # Имена CSS и JS не меняются при правках, поэтому только с ревалидацией
    location ~ ^/assets/home/(css|js)/ { add_header Cache-Control "no-cache" always; }
    # Картинки, шрифты и Swiper меняются редко
    location /assets/home/ { expires 30d; }

    # Всё остальное — старый сайт, пока его не перенесли
    location / {
        proxy_pass https://OLD_SERVER_IP;   # адрес текущего сервера (origin), не домен за Cloudflare
        proxy_set_header Host bogemia.ua;
        proxy_ssl_server_name on;
        proxy_ssl_name bogemia.ua;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

Перед переключением DNS проверьте три вещи:

1. **CORS у API.** `back.bogemia.ua` должен разрешать запросы с домена, на котором будет страница. Если это bogemia.ua, ничего не меняется. Если другой домен, добавьте его в CORS-настройки WordPress.
2. **reCAPTCHA.** Если домен меняется, добавьте его в консоли reCAPTCHA для ключа `6LdjuI0qAAAAABZUCYwmB0xoZUmp3apK9s7Ve-lK`.
3. **Cloudflare.** Защита от ботов на `back.bogemia.ua` не мешает обычным браузерам, но не включайте её на сам `public/`: она мешает поисковикам и превью в соцсетях.

Content-Security-Policy лучше сначала включить в режиме `Report-Only`: контейнер GTM может подгружать скрипты, о которых здесь неизвестно. Домены, к которым обращаются сама страница и её счётчики:

- свой домен;
- `back.bogemia.ua`;
- `connect.facebook.net`, `www.facebook.com`;
- `www.googletagmanager.com`, `www.google-analytics.com`;
- `www.clarity.ms`, `*.clarity.ms`;
- `analytics.tiktok.com`;
- `ct.streamtele.com`;
- `player.vimeo.com`, `*.vimeocdn.com`;
- `www.google.com`, `www.gstatic.com` (reCAPTCHA).

## Как править

- Тексты, ссылки, баннеры: прямо в `public/index.html`.
- Поведение: `public/assets/home/js/app.js` (читаемый код с комментариями).
- Счётчики и пиксели: `public/assets/home/js/trackers.js`.

Если правили файлы в `public/` напрямую, повторите те же правки в `build/src/`. Иначе следующая пересборка их перезапишет.

## Пересборка и тесты (папка `build/`)

- `build/input/`: снимок оригинала:
  - HTML страницы (`home.html`);
  - CSS (`css/`);
  - картинки: исходные в `raw_assets/`, в WebP в `opt_assets/`, описание в `manifest.json`;
  - иконки, извлечённые из JS-кода (`icons.json`);
  - данные страницы из React Server Components (`flight.txt`): категории, меню;
  - Swiper (`vendor_dl/`).
- `build/src/`: написанный вручную код (`app.src.js`, `trackers.js`, `copy-source.js`, `home.css`).
- `build/build.sh`: собирает `public/` из `input/` и `src/`. Нужен только `python3`. Файлы перезаписываются, ничего не удаляется.
- `build/test.sh`: 31 автоматическая проверка в Google Chrome. Проверяются меню, поиск, слайдеры, модальные окна, маска и валидация телефона, отправка заявки с UTM и событиями аналитики, бургер, видео и ошибки в консоли. Запросы к API перехватываются, настоящие заявки не уходят. Первый запуск: `cd build/tools && npm install`.
- `build/tools/states.js`: скриншоты открытых состояний (меню, поиск, окна, бургер):

  ```sh
  node tools/states.js http://127.0.0.1:8765/ <папка>
  ```
