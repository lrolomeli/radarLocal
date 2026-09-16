export default {
  testEnvironment: "node",
  testMatch: ["**/tests/**/*.test.js"],
  setupFiles: ["<rootDir>/tests/helpers/env.js"],
  testTimeout: 30000,
  maxWorkers: 1,
  verbose: true,
};
