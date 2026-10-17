module.exports = {
    testEnvironment: "node",
    rootDir: "src",
    coverageDirectory: "<rootDir>/../coverage",
    collectCoverageFrom: ["**/*.ts", "!**/__tests__/**", "!**/*.d.ts"],
    // one uncovered statement, branch and line left, the dead branch in validateJsonSemantics
    coverageThreshold: {
        global: { statements: 99, branches: 98, functions: 100, lines: 98 },
    },
    transform: {
        "^.+\\.tsx?$": ["ts-jest", { diagnostics: { ignoreCodes: [151002] } }],
    },
};
