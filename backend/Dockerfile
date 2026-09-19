# Базовий образ від самої команди Puppeteer — у ньому вже встановлено весь
# список системних бібліотек, потрібних Chromium для запуску (libnss3,
# libatk-bridge2.0-0, libgbm1 тощо). Саме відсутність цих бібліотек — причина
# №1, чому Puppeteer падає в "голих" Docker-образах з помилкою
# "Failed to launch the browser process". Версію Chromium, яку реально
# використовуватиме застосунок, все одно визначає npm-пакет "puppeteer" із
# package.json (він завантажує власний Chromium під час npm ci нижче) —
# образ потрібен лише заради системних бібліотек, а не заради вбудованого
# в нього браузера.
FROM ghcr.io/puppeteer/puppeteer:latest

USER root
WORKDIR /app

# Явно дозволяємо npm завантажити Chromium під час встановлення — деякі теги
# цього образу вимикають завантаження за замовчуванням (щоб не дублювати
# вбудований браузер), а нам потрібна версія, що точно відповідає пакету
# "puppeteer" у package.json.
ENV PUPPETEER_SKIP_DOWNLOAD=false
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=false

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npm run build

RUN chown -R pptruser:pptruser /app
USER pptruser

ENV NODE_ENV=production
EXPOSE 3000

# Міграції застосовуються при кожному старті контейнера: "prisma migrate
# deploy" ідемпотентний (накатує лише нові міграції), тож це безпечно робити
# автоматично при кожному деплої — не треба виконувати вручну окремим кроком.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
