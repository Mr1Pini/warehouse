/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  setupFiles: ["<rootDir>/src/__tests__/setup-env.ts"],
  testMatch: ["<rootDir>/src/**/*.test.ts"],
  // Тести б'ють у реальну БД і піднімають транзакції — дефолтних 5с замало
  testTimeout: 30000,
  // Тести виконуються послідовно: вони ділять одну тестову базу
  maxWorkers: 1,
};
