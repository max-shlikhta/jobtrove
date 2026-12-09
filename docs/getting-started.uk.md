# Як запустити Jobtrove без досвіду в розробці

[English](getting-started.md)

Ця інструкція крок за кроком допоможе запустити Jobtrove на вашому комп'ютері з Mac або Windows.
Програмувати не потрібно: ви лише скопіюєте кілька команд у термінал. Найбільше часу займе
очікування завантажень.

Усе, що ви вносите в Jobtrove, зберігається тільки на вашому комп'ютері.

## 1. Встановіть Docker Desktop

Docker Desktop — це безкоштовна програма, у якій працюють Jobtrove і його база даних.

1. Завантажте її з [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/)
   і встановіть. На Windows інсталятор може попросити перезавантажити комп'ютер.
2. Відкрийте Docker Desktop. Програма готова, коли значок кита з'явиться в рядку меню (Mac) або
   біля годинника (Windows).

## 2. Завантажте Jobtrove

1. Відкрийте [github.com/max-shlikhta/jobtrove](https://github.com/max-shlikhta/jobtrove).
2. Натисніть зелену кнопку **Code**, потім **Download ZIP**.
3. Розпакуйте архів у папку «Документи» і перейменуйте папку `jobtrove-main` на `jobtrove`.

## 3. Відкрийте термінал у цій папці

- **Mac:** відкрийте програму «Термінал» (натисніть Cmd + Пробіл і наберіть «Термінал») і введіть:

  ```sh
  cd ~/Documents/jobtrove
  ```

- **Windows:** клацніть правою кнопкою по папці `jobtrove` і виберіть **Open in Terminal**.

Кожну команду нижче вводьте або вставляйте окремо і натискайте Enter.

## 4. Створіть файли налаштувань

```sh
cp .env.example .env
cp .env.production.example .env.production
```

## 5. Задайте секретний ключ

Jobtrove потребує довгого випадкового рядка, щоб захищати входи в акаунти. Створіть його:

- **Mac:**

  ```sh
  openssl rand -base64 32
  ```

- **Windows:**

  ```sh
  docker run --rm alpine sh -c "head -c 32 /dev/urandom | base64"
  ```

Скопіюйте рядок, який з'явиться. Потім відкрийте файл налаштувань:

- **Mac:** `open -e .env.production`
- **Windows:** `notepad .env.production`

Знайдіть рядок:

```
AUTH_SECRET=change-me-to-a-long-random-string
```

Замініть усе після `=` скопійованим рядком, збережіть і закрийте файл.

## 6. Запустіть Jobtrove

```sh
docker compose up -d
```

Під час першого запуску Jobtrove завантажується, це триває кілька хвилин. Наступні запуски
займають секунди.

## 7. Користуйтеся

Відкрийте в браузері [http://localhost:38590](http://localhost:38590) і створіть акаунт.
Мову інтерфейсу можна змінити перемикачем мови вгорі сторінки.

Щоночі резервна копія ваших даних зберігається в папку `jobtrove-backups` поруч із папкою
`jobtrove`. Копії зберігаються два тижні.

## Щоденне користування

- Jobtrove вмикається сам щоразу, коли працює Docker Desktop. Повторювати кроки вище не потрібно.
- **Зупинити:** відкрийте термінал у папці `jobtrove` (крок 3) і введіть `docker compose stop`.
- **Оновити до нової версії:** у тій самій папці введіть `docker compose pull`, потім
  `docker compose up -d`. Ваші дані збережуться.
- **Щоб зареєструватися могли тільки ви:** після створення акаунта відкрийте `.env.production`
  (крок 5), замініть `SIGNUP=open` на `SIGNUP=closed`, збережіть і введіть `docker compose up -d`.

## Щось пішло не так?

- **«Cannot connect to the Docker daemon»** або схожа помилка: Docker Desktop не запущено.
  Відкрийте його, дочекайтеся значка кита і спробуйте ще раз.
- **Сторінка localhost:38590 не відкривається:** зачекайте хвилину після `docker compose up -d`
  і оновіть сторінку. Якщо не допомогло, введіть `docker compose logs app` і подивіться останні
  рядки.
- **«port is already allocated»:** порт 38590 зайнятий іншою програмою. Закрийте її або
  попросіть допомоги в [issue](https://github.com/max-shlikhta/jobtrove/issues).

Інші можливості, наприклад доступ до Jobtrove з телефона поза домом через Tailscale, описані в
[README](../README.md#run-your-own-copy) (англійською).
