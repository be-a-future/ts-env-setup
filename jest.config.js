/** @type {import('jest').Config} */
module.exports = {
	testEnvironment: 'node',
	rootDir: 'src',
	transform: {
		'^.+\\.tsx?$': ['ts-jest', { diagnostics: { ignoreCodes: [151002] } }],
	},
};
