module.exports = {
    testEnvironment: "node",
    rootDir: "src",
    coverageDirectory: "<rootDir>/../coverage",
    collectCoverageFrom: ["**/*.ts", "!**/__tests__/**", "!**/*.d.ts"],
    coverageThreshold: {
        global: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
    transform: {
        "^.+\\.tsx?$": ["ts-jest", { diagnostics: { ignoreCodes: [151002] } }],
    },
};
