/** @type {import("jest").Config} */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testRegex: "\\.spec\\.ts$",
  moduleNameMapper: {
    "^@serviceflow/contracts$": "<rootDir>/../contracts/src/index.ts",
  },
  transform: {
    "^.+\\.ts$": [
      "ts-jest",
      {
        tsconfig: {
          module: "commonjs",
          esModuleInterop: true,
          strict: true,
          ignoreDeprecations: "6.0",
          types: ["jest", "node"],
        },
      },
    ],
  },
};
