/** @type {import("jest").Config} */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/test"],
  testRegex: "\\.integration\\.spec\\.ts$",
  moduleNameMapper: {
    "^@serviceflow/contracts$": "<rootDir>/../../packages/contracts/src/index.ts",
    "^@serviceflow/application$": "<rootDir>/../../packages/application/src/index.ts",
    "^@serviceflow/config$": "<rootDir>/../../packages/config/src/index.ts",
    "^@serviceflow/database$": "<rootDir>/../../packages/database/src/index.ts",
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
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          types: ["jest", "node"],
        },
      },
    ],
  },
};
