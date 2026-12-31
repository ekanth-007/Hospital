export default [{
  files: ['**/*.{js,jsx}'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
  rules: { 'no-unreachable': 'error', 'no-constant-condition': 'error', 'valid-typeof': 'error' }
}];
