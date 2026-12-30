// Configuración de ESLint en formato plano ("flat config"), el único que
// entiende ESLint 9. No hay `.eslintrc`: este archivo es la fuente completa.
//
// El orden importa — cada objeto del array pisa las reglas de los anteriores
// para los archivos que casan con su `files`.
import js from '@eslint/js';
import globals from 'globals';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  // Salida de build y dependencias: nada que revisar ahí.
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },

  // Código de la app. El chequeo de tipos lo hace `tsc -b`, así que aquí no se
  // activa el modo con información de tipos: duplicaría el trabajo y haría el
  // lint mucho más lento.
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      parser: tsparser,
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: globals.browser,
    },
    plugins: {
      '@typescript-eslint': tseslint,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...tseslint.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,

      // TypeScript ya resuelve los identificadores, y la regla base no conoce
      // los tipos globales del DOM ni los `type` importados.
      'no-undef': 'off',
      // La versión de TypeScript es la que vale: la base da falsos positivos
      // con sobrecargas, enums y parámetros de tipo.
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],

      // Fast Refresh solo funciona si el módulo exporta componentes y nada más.
      // `allowConstantExport` deja pasar las constantes, que no lo rompen.
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },

  // Archivos de configuración del proyecto: corren en Node, no en el navegador.
  {
    files: ['*.config.{js,ts}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      parser: tsparser,
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-undef': 'off',
    },
  },
];
