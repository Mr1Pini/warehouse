/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  setupFiles: ["<rootDir>/src/__tests__/setup-env.ts"],
  setupFilesAfterEnv: ["<rootDir>/src/__tests__/setup-server.ts"],
  testMatch: ["<rootDir>/src/**/*.test.ts"],
  testTimeout: 30000,
  maxWorkers: 1,
};
