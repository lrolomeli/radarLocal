export default {
  testEnvironment: "node",
  testMatch: ["**/tests/**/*.test.js"],
  setupFiles: ["<rootDir>/tests/helpers/env.js"],
  testTimeout: 30000,
  maxWorkers: 1,
  verbose: true,
  collectCoverageFrom: [
    "src/**/*.js",
    "routes/**/*.js",
    "helpers/**/*.js",
    "middleware/**/*.js",
    "!src/boot/worker.js",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text-summary", "lcov"],
  coverageThreshold: {
    global: {
      statements: 70,
      branches: 55,
      functions: 75,
      lines: 73,
    },
  },
};
