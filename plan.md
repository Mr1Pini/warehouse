# Warehouse Management System — план реалізації

Цей файл — узгоджена специфікація проєкту для проєктно-технологічної практики. Перед початком реалізації прочитай цей документ повністю: він описує архітектуру, схему БД, функціонал і стиль, які вже узгоджені з користувачем і **не потребують повторного обговорення**, якщо явно не сказано інше.

## 1. Тема та мета

Розробка вебсистеми управління складським обліком та аналізу товарообігу: клієнт-серверна архітектура, REST API з автентифікацією та розподілом ролей доступу, модулі обліку товарних операцій (прихід, списання, інвентаризація) з автоматичним сповіщенням про дефіцит за пороговими значеннями та експортом звітів у PDF/Excel.

## 2. Стек технологій

| Шар | Технологія |
|---|---|
| Frontend | React + Vite, **TypeScript**, Tailwind CSS |
| Backend | Node.js + Express, **TypeScript** |
| База даних | PostgreSQL |
| ORM | Prisma |
| Автентифікація | JWT (JSON Web Token) + bcrypt для хешування паролів, RBAC (рольова модель доступу) |
| Генерація PDF | Puppeteer (HTML-шаблон → PDF) |
| Генерація Excel | exceljs |
| Валідація вхідних даних | zod |
| Документація REST API | Swagger UI (OpenAPI 3.0) на `/api-docs`; схеми тіл запитів генеруються з тих самих zod-схем (`zod-to-json-schema`), тож не розходяться з валідацією |

Весь проєкт пишеться на **TypeScript** — і бекенд, і фронтенд. Prisma автоматично генерує TS-типи зі схеми БД, тому типи можна переносити між шарами без дублювання.

## 3. Структура проєкту

```
warehouse/
├── backend/
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/            # login, register, JWT
│   │   │   ├── users/           # CRUD користувачів (ADMIN-only)
│   │   │   ├── products/        # каталог товарів
│   │   │   ├── suppliers/       # постачальники + рейтинг
│   │   │   ├── transactions/    # INCOMING / OUTGOING / WRITE_OFF
│   │   │   ├── inventory/       # інвентаризація
│   │   │   ├── notifications/   # дефіцит-сповіщення
│   │   │   ├── analytics/       # товарообіг, графіки
│   │   │   └── reports/         # PDF/Excel експорт
│   │   ├── middleware/          # authenticate.ts, requireRole.ts, errorHandler.ts, validate.ts
│   │   ├── lib/prisma.ts        # singleton PrismaClient
│   │   ├── app.ts
│   │   └── server.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── .env / .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── pages/                # Login, Dashboard, Products, Suppliers, Transactions, Inventory, Analytics, Notifications
│   │   ├── components/           # Table, Modal, RoleGuard, DeficitBadge, NotificationBell...
│   │   ├── api/                  # хуки на кожен ресурс (react-query)
│   │   ├── context/AuthContext.tsx
│   │   ├── router.tsx
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   └── tsconfig.json
├── plan.md                       # цей файл
├── .gitignore
└── README.md
```

Кожен backend-модуль — трійка `*.routes.ts` → `*.controller.ts` → `*.service.ts`: роут прив'язує Express-маршрут і `requireRole`, контролер парсить request/response, сервіс містить бізнес-логіку й звернення до Prisma.

## 4. Схема бази даних (Prisma)

```prisma
enum Role {
  ADMIN
  MANAGER
  STOREKEEPER
}

enum TransactionType {
  INCOMING
  OUTGOING
  WRITE_OFF
  ADJUSTMENT
}

model User {
  id            String   @id @default(uuid())
  full_name     String
  email         String   @unique
  password_hash String
  role          Role
  is_active     Boolean  @default(true)
  created_at    DateTime @default(now())

  transactions      Transaction[]
  inventory_checks  InventoryCheck[]
}

model Supplier {
  id           String   @id @default(uuid())
  name         String
  contact_info String?
  rating       Float?   // % виконання поставок; кешується, перераховується після кожного INCOMING
  created_at   DateTime @default(now())

  products     Product[]
  transactions Transaction[]
}

model Product {
  id             String   @id @default(uuid())
  sku            String   @unique
  name           String
  category       String
  purchase_price Decimal  @db.Decimal(10, 2)
  selling_price  Decimal  @db.Decimal(10, 2)
  quantity       Int      @default(0)
  min_threshold  Int      @default(0)
  supplier_id    String?  // "основний" постачальник для довідки, не обмеження
  is_active      Boolean  @default(true)
  created_at     DateTime @default(now())
  updated_at     DateTime @updatedAt

  supplier          Supplier?          @relation(fields: [supplier_id], references: [id])
  transaction_items TransactionItem[]
  inventory_checks  InventoryCheck[]
  notifications     Notification[]
}

model Transaction {
  id          String           @id @default(uuid())
  user_id     String
  type        TransactionType
  client_name String?          // тільки для OUTGOING
  supplier_id String?          // тільки для INCOMING
  reason      String?          // тільки для WRITE_OFF / ADJUSTMENT
  created_at  DateTime         @default(now())

  user            User             @relation(fields: [user_id], references: [id])
  supplier        Supplier?        @relation(fields: [supplier_id], references: [id])
  items           TransactionItem[]
  inventory_check InventoryCheck?
}

model TransactionItem {
  id               String  @id @default(uuid())
  transaction_id   String
  product_id       String
  ordered_quantity Int?    // тільки для INCOMING — для розрахунку недопоставки
  quantity         Int     // фактична кількість — застосовується до Product.quantity
  price            Decimal @db.Decimal(10, 2)  // знімок ціни на момент операції

  transaction Transaction @relation(fields: [transaction_id], references: [id])
  product     Product     @relation(fields: [product_id], references: [id])
}

model InventoryCheck {
  id             String   @id @default(uuid())
  product_id     String
  user_id        String
  expected_qty   Int
  actual_qty     Int
  difference     Int
  transaction_id String?  @unique  // заповнюється лише якщо difference != 0 (створюється ADJUSTMENT)
  created_at     DateTime @default(now())

  product     Product      @relation(fields: [product_id], references: [id])
  user        User         @relation(fields: [user_id], references: [id])
  transaction Transaction? @relation(fields: [transaction_id], references: [id])
}

model Notification {
  id         String   @id @default(uuid())
  product_id String
  message    String
  is_read    Boolean  @default(false)
  created_at DateTime @default(now())

  product Product @relation(fields: [product_id], references: [id])
}
```

### 4.1. Призначення кожного поля (короткий довідник)

- **User.password_hash** — хеш bcrypt, ніколи не сирий пароль. Логін: `bcrypt.compare(inputPassword, password_hash)`.
- **User.role** — зашивається в payload JWT-токена при логіні; middleware `requireRole([...])` перевіряє цю роль на кожному захищеному маршруті.
- **User.is_active / Product.is_active** — м'яке блокування/деактивація замість фізичного видалення (щоб не ламати FK у історичних записах транзакцій).
- **Supplier.rating** — НЕ вводиться вручну. Перераховується автоматично одразу після створення кожної `INCOMING`-транзакції:
  ```
  rating = SUM(TransactionItem.quantity) / SUM(TransactionItem.ordered_quantity) * 100
  ```
  по всіх INCOMING-транзакціях цього постачальника. Результат кешується в колонку для швидкого читання (без агрегації при кожному перегляді).
- **Product.supplier_id** — "основний" постачальник товару, для довідки й автопідстановки у формах. НЕ обмежує, від кого фактично можна оформити прихід — те визначається `Transaction.supplier_id` окремо. Multi-supplier (багато-до-багатьох) логіка свідомо НЕ реалізується.
- **Product.selling_price** — при створенні товару фронт автоматично пропонує `purchase_price × коефіцієнт націнки` (константа, наприклад 1.3), але поле лишається редагованим вручну перед збереженням.
- **Product.quantity** — це "жива" колонка поточного залишку, яку фізично оновлює кожна операція (не рахується сумою на льоту):
  - INCOMING → `quantity += прийнята кількість`
  - OUTGOING → `quantity -= продана кількість`
  - WRITE_OFF → `quantity -= списана кількість`
  - ADJUSTMENT (з інвентаризації) → `quantity = actual_qty`
- **Transaction.type** — один тип на документ, визначає які з опціональних полів (`client_name`/`supplier_id`/`reason`) заповнені. Це свідомо єдина таблиця для всіх видів операцій (полегшує єдиний журнал/історію), а не 4 окремі таблиці — коректність "яке поле для якого типу обов'язкове" перевіряється на рівні API-валідації (zod), не на рівні БД.
- **TransactionItem.ordered_quantity** — заповнюється лише для INCOMING. `ordered_quantity > quantity` → зафіксована недопоставка → перерахунок `Supplier.rating`.
- **TransactionItem.price** — знімок ціни на момент операції (копіюється з `Product.selling_price`/`purchase_price` як дефолт, редагований вручну перед збереженням). Незалежний від подальших змін ціни товару — стара накладна завжди показує реальну тодішню ціну.
- **InventoryCheck.expected_qty** — це `Product.quantity` на момент початку перевірки; `actual_qty` — введене комірником число; `difference = actual_qty - expected_qty`.
- **InventoryCheck.transaction_id** — якщо `difference != 0`, автоматично створюється `Transaction{ type: ADJUSTMENT }` + відповідний `TransactionItem`, і лінкується сюди. Якщо різниці немає — `Transaction` не створюється.
- **Notification.is_read** — прапорець "переглянуто". Дзвіночок у шапці показує `COUNT(is_read = false)` і короткий список; окрема сторінка `/notifications` показує повну історію.

## 5. Ролі й доступ (RBAC-матриця)

| Дія | ADMIN | MANAGER | STOREKEEPER |
|---|:---:|:---:|:---:|
| Керування користувачами | ✅ | ❌ | ❌ |
| CRUD товарів/постачальників | ✅ | ✅ | 👁 перегляд |
| Прихід / Продаж / Списання | ✅ | ✅ | ✅ |
| Інвентаризація | ✅ | ✅ | ✅ |
| Аналітика / товарообіг | ✅ | ✅ | ❌ |
| Експорт звітів PDF/Excel | ✅ | ✅ | лише власні накладні |

Реалізація: JWT payload містить `role` → middleware `authenticate` розшифровує токен і кладе `req.user` → middleware `requireRole([...])` на кожному маршруті перевіряє належність ролі до дозволеного списку, повертає `403` до виконання бізнес-логіки.

## 6. Функціональні модулі

### 6.1. Auth & Users
Реєстрація/логін через email+пароль (bcrypt), видача JWT. ADMIN керує списком користувачів (створення/деактивація комірників і менеджерів).

### 6.2. Товари
Таблиця з пошуком за назвою/SKU, фільтр за категорією, індикатор дефіциту (`quantity <= min_threshold` — виділення рядка). CRUD з валідацією унікальності SKU. Автопідстановка `selling_price` при вводі `purchase_price`.

### 6.3. Постачальники
CRUD, картка показує кешований `rating` (%), історію поставок (список INCOMING-транзакцій цього постачальника з фактом недопоставок).

### 6.4. Складські операції
- **Прихід (INCOMING)**: накладна з позиціями (товар, `ordered_quantity`, `quantity` фактично прийнято, ціна). Атомарно: збільшення `Product.quantity`, перерахунок `Supplier.rating`.
- **Продаж (OUTGOING)**: накладна з `client_name`, атомарне зменшення залишку з перевіркою достатності (`updateMany` + `count` перевірка, race-safe без явного лока рядка).
- **Списання (WRITE_OFF)**: накладна з `reason` (брак/пошкодження/строк придатності), зменшення залишку.

### 6.5. Інвентаризація
Окрема сторінка `/inventory`: форма (обрати товар → ввести `actual_qty`) + таблиця історії проведених переоблікiв. При розбіжності — автоматичне створення `ADJUSTMENT`-транзакції (див. розділ 4.1).

### 6.6. Сповіщення про дефіцит
Подієва генерація (не періодична перевірка "раз на годину"): після кожної операції, що зменшує `Product.quantity` (OUTGOING/WRITE_OFF/ADJUSTMENT), сервіс перевіряє `quantity <= min_threshold` і створює `Notification`, якщо ще немає непрочитаного сповіщення по цьому товару (захист від спаму однаковими сповіщеннями). UI: дзвіночок у шапці (останні непрочитані) + сторінка `/notifications` (повна історія, фільтр, "позначити все прочитаним").

### 6.7. Аналітика / товарообіг
Окремий модуль (ADMIN/MANAGER):
- топ товарів за оборотом за період;
- товари без руху за N днів;
- динаміка продажів (графік по днях/тижнях);
- маржа (`selling_price - purchase_price`) по товару/категорії;
- рейтинг постачальників (звіт).

### 6.8. Звіти й документи
- PDF для конкретної накладної/звіту: HTML-шаблон (той самий CSS-підхід, що й фронтенд) → рендериться в PDF через headless Chromium (**Puppeteer**, обраний варіант). Дані для шаблону — прямий Prisma-запит з `include` (JOIN `Transaction` + `TransactionItem` + `Product`), жодного ручного введення — усе автоматично з уже збережених у БД даних.
- Excel для табличних звітів (залишки, оборот, дефіцитні позиції) — через **exceljs**.
- Окремий звіт "Дефіцитні товари" формується напряму з `Product` (`WHERE quantity <= min_threshold`), а не з таблиці `Notification` (та відображає поточний стан, а не історію подій).
- Уся історія накладних зберігається безстроково в БД — будь-який документ можна перегенерувати за `id` або знайти за діапазоном дат (`GET /transactions?from=&to=&type=`).

## 7. Наскрізні технічні вимоги

- **Конкурентний доступ**: усі операції, що змінюють `Product.quantity`, виконуються атомарним умовним запитом:
  ```ts
  const result = await prisma.product.updateMany({
    where: { id: productId, quantity: { gte: qty } },
    data: { quantity: { decrement: qty } }
  });
  if (result.count === 0) throw new Error("Недостатньо залишку");
  ```
  Перевірка й зміна відбуваються в одній інструкції БД — без проміжного "прочитати → перевірити → записати", що усуває гонку станів при одночасних запитах.
- Усі операції зі зміною БД (транзакція + позиції + оновлення залишку + сповіщення) — в одному `prisma.$transaction`.
- Валідація вхідних даних — `zod`-схема на кожен endpoint, специфічна для типу транзакції (наприклад: `reason` обов'язковий для WRITE_OFF).
- Централізований error-handler middleware.
- `.env` у `.gitignore`, є `.env.example` із заглушками.
- Гроші — `Decimal` у Prisma; на виході з API конвертувати в `number`/`string` явно (Decimal.js об'єкт не серіалізується напряму в JSON так, як очікує фронт).

## 8. Стиль оформлення (UI)

На основі огляду реальних систем складського обліку (Odoo Inventory, Zoho Inventory) — робочий екран таких систем відрізняється від їхніх маркетингових сайтів: це не яскраві промо-сторінки з ілюстраціями, а щільні, стримані інтерфейси для щоденної роботи з даними.

**Обраний напрямок: "SaaS admin panel"-стилістика з темним фірмовим сайдбаром "Глибокий смарагд"** (переглянуто під час розробки — початковий варіант із дефолтним `indigo-600` виглядав як типовий шаблон, без візуальної ідентичності).

- **Фон робочої області**: тепле майже-біле полотно (`#FAFBF9`), не холодний сірий — менше втоми очей при роботі з таблицями весь день.
- **Навігація**: фіксований темний лівий сайдбар (`#0B2E23`, глибокий смарагдовий) з іконками + підписами (Дашборд, Товари, Постачальники, Операції, Інвентаризація, Аналітика, Сповіщення, Звіти, Користувачі за роллю); активний пункт підсвічується світло-смарагдовим (`#34D399`) на трохи світлішому фоні (`#123D30`). Той самий темний тон повторюється на брендованій панелі сторінки логіну — впізнаваність від першого екрана.
- **Основний акцентний колір**: глибокий teal/смарагд (`teal-700` / `#0F766E` у термінах Tailwind) — для кнопок дій, посилань, фокус-рингів. Свідомо не типовий `indigo-600` з дефолтних SaaS-шаблонів: зелений/смарагдовий асоціюється з обліком і фінансами (колір бухгалтерської книги).
- **Нейтральна шкала**: власна палітра `ink-*` із легким зеленуватим підтоном замість дефолтного Tailwind `gray-*` — межі карток, роздільники рядків, другорядний текст. Дрібна деталь, яка на масштабі всього застосунку відрізняє "продуманий інтерфейс" від "з коробки".
- **Семантичні кольори — лише для сенсу, не для декору, і НЕЗМІННІ незалежно від акценту**:
  - зелений — залишок у нормі, тип операції "Прихід";
  - жовтий/бурштиновий — близько до порогу;
  - червоний — дефіцит (`quantity <= min_threshold`), критичний стан, тип операції "Списання".
- **Таблиці** — головна робоча поверхня: тонкі розділювачі рядків замість важких рамок карток, компактна висота рядка, табличне вирівнювання чисел (SKU, кількість, ціна), тінтований заголовок (`ink-100`) для легкого структурного акценту.
- **Картки** — для короткого зведення на дашборді (KPI-плитки: "Товарів на складі", "Товари з дефіцитом", "Витрати", "Прибуток" — останні дві лише для ADMIN/MANAGER) і для згрупованих панелей аналітики/звітів, не для кожного елемента інтерфейсу.
- **Типографіка**: чистий sans-serif — **Inter** (безкоштовний Google Font, добре поєднується з Tailwind за замовчуванням).
- Без декоративних ілюстрацій, градієнтів чи маркетингових фото — це внутрішній робочий інструмент, не сайт продажу.

## 9. Дорожня карта реалізації

1. **Фундамент**: Prisma-схема + міграції, Express-скелет (TS), JWT auth, RBAC middleware.
2. **CRUD базових сутностей**: users (admin-only), suppliers, products (пошук за назвою/SKU).
3. **Складські операції**: INCOMING (+ перерахунок rating), OUTGOING, WRITE_OFF — усі через `$transaction` з атомарним оновленням залишку.
4. **Інвентаризація** + автогенерація ADJUSTMENT-транзакцій.
5. **Дефіцит-сповіщення** (подієва генерація, дзвіночок + сторінка) **+ модуль аналітики**.
6. **Експорт PDF/Excel** (Puppeteer + exceljs) + полірування UI за стилем з розділу 8, базові тести на критичну бізнес-логіку (розрахунок rating, зміна залишків, генерація ADJUSTMENT).

---

*Джерела для розділу стилю: [Odoo Inventory](https://www.odoo.com/app/inventory), [Zoho Inventory](https://www.zoho.com/inventory/).*
