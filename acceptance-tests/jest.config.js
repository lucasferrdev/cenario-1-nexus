module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  testTimeout: 15000,
  reporters: ['default', '<rootDir>/requirement-reporter.js'],
};
