# Getting started without a developer background

[Українською](getting-started.uk.md)

This guide sets up Jobtrove on your own Mac or Windows computer, step by step. You do not need to
know programming: you will copy a few commands into a terminal. Most of the time goes into
waiting for downloads.

Everything you enter in Jobtrove stays on your computer.

## 1. Install Docker Desktop

Docker Desktop is a free program that runs Jobtrove and its database for you.

1. Download it from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/)
   and install it. On Windows the installer may ask you to restart the computer.
2. Open Docker Desktop. It is ready when the whale icon appears in the menu bar (Mac) or next to
   the clock (Windows).

## 2. Download Jobtrove

1. Open [github.com/max-shlikhta/jobtrove](https://github.com/max-shlikhta/jobtrove).
2. Click the green **Code** button, then **Download ZIP**.
3. Unzip the file into your Documents folder and rename the folder from `jobtrove-main` to
   `jobtrove`.

## 3. Open a terminal in that folder

- **Mac:** open the Terminal app (press Cmd + Space and type "Terminal") and enter:

  ```sh
  cd ~/Documents/jobtrove
  ```

- **Windows:** right-click the `jobtrove` folder and choose **Open in Terminal**.

Type or paste each command below and press Enter.

## 4. Create the settings files

```sh
cp .env.example .env
cp .env.production.example .env.production
```

## 5. Set a secret key

Jobtrove needs a long random string to protect sign-ins. Create one:

- **Mac:**

  ```sh
  openssl rand -base64 32
  ```

- **Windows:**

  ```sh
  docker run --rm alpine sh -c "head -c 32 /dev/urandom | base64"
  ```

Copy the line it prints. Then open the settings file:

- **Mac:** `open -e .env.production`
- **Windows:** `notepad .env.production`

Find this line:

```
AUTH_SECRET=change-me-to-a-long-random-string
```

Replace everything after `=` with the line you copied, then save and close the file.

## 6. Start Jobtrove

```sh
docker compose up -d
```

The first start downloads Jobtrove and takes a few minutes. Later starts take seconds.

## 7. Use it

Open [http://localhost:38590](http://localhost:38590) in your browser and create an account.

Every night a backup of your data is saved to the `jobtrove-backups` folder next to the
`jobtrove` folder. Two weeks of backups are kept.

## Everyday use

- Jobtrove starts by itself whenever Docker Desktop is running. You do not need to repeat the
  steps above.
- **Stop it:** open a terminal in the `jobtrove` folder (step 3) and run `docker compose stop`.
- **Update to a new version:** in the same folder run `docker compose pull`, then
  `docker compose up -d`. Your data stays.
- **Only you should be able to sign up:** after creating your account, open `.env.production`
  (step 5), change `SIGNUP=open` to `SIGNUP=closed`, save, and run `docker compose up -d`.

## Something went wrong?

- **"Cannot connect to the Docker daemon"** or a similar error: Docker Desktop is not running.
  Open it, wait for the whale icon, and try again.
- **The page at localhost:38590 does not open:** wait a minute after `docker compose up -d` and
  reload. If it still does not open, run `docker compose logs app` and look at the last lines.
- **"port is already allocated":** another program uses port 38590. Close it, or ask for help in
  an [issue](https://github.com/max-shlikhta/jobtrove/issues).

More options, such as opening Jobtrove from your phone outside home with Tailscale, are in the
[README](../README.md#run-your-own-copy).
