/** @type {import('jest').Config} */
module.exports = {
    testEnvironment: "node",
    rootDir: "src",
    coverageDirectory: "<rootDir>/../coverage",
    transform: {
        "^.+\\.tsx?$": ["ts-jest", { diagnostics: { ignoreCodes: [151002] } }],
    },
};
