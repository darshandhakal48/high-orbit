import comments from "@eslint-community/eslint-plugin-eslint-comments";
import boundaries from "eslint-plugin-boundaries";
import checkFile from "eslint-plugin-check-file";
import importX from "eslint-plugin-import-x";
import n from "eslint-plugin-n";
import playwright from "eslint-plugin-playwright";
import security from "eslint-plugin-security";
import sonarjs from "eslint-plugin-sonarjs";
import testingLibrary from "eslint-plugin-testing-library";
import vitest from "eslint-plugin-vitest";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";

const eslintConfig = defineConfig([
  // ─────────────────────────────────────────────────────────────
  // 01. GLOBAL CONFIGURATION & IGNORES
  // ─────────────────────────────────────────────────────────────
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "dist/**",
    "node_modules/**",
    "next-env.d.ts",
    "*.log",
    "pnpm-lock.yaml",
  ]),

  // ─────────────────────────────────────────────────────────────
  // 02. NEXT.JS CORE & PRESETS (Foundation)
  // ─────────────────────────────────────────────────────────────
  ...nextVitals,
  ...nextTs,

  // ─────────────────────────────────────────────────────────────
  // 03. SHARED PLUGINS & SETTINGS
  // ─────────────────────────────────────────────────────────────
  {
    plugins: {
      "import-x": importX,
      boundaries,
      "check-file": checkFile,
      security,
      sonarjs,
      "eslint-comments": comments,
    },
    settings: {
      "import-x/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
        node: true,
      },
      // Architectural element categorization (Hybrid / Feature-Sliced structure)
      "boundaries/elements": [
        {
          type: "app",
          pattern: "src/app/**",
          partialMatch: false,
        },
        {
          type: "feature",
          pattern: "src/features/*/**",
          capture: ["featureName"],
          partialMatch: false,
        },
        {
          type: "shared",
          pattern: "src/shared/**",
          partialMatch: false,
        },
      ],
      "boundaries/ignore": ["**/*.test.*", "**/*.spec.*"],
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 04. JAVASCRIPT CORE RULES (@eslint/js)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    rules: {
      // A. Variables and declarations
      "no-var": "error", // Core
      "prefer-const": "error", // Core
      "no-const-assign": "error", // Core
      "init-declarations": "off", // Opinionated
      "vars-on-top": "off", // Opinionated

      // B. Control flow and logic
      "no-constant-condition": "error", // Core
      "no-dupe-else-if": "error", // Core
      "no-duplicate-case": "error", // Core
      "no-fallthrough": "error", // Core
      "default-case-last": "warn", // Advanced
      "default-case": "off", // Opinionated
      "no-empty": "error", // Core
      "no-empty-pattern": "error", // Core
      "no-else-return": "warn", // Advanced
      "no-unreachable": "error", // Core
      "no-unreachable-loop": "error", // Core
      "no-unsafe-finally": "error", // Core
      curly: ["warn", "all"], // Advanced
      eqeqeq: ["error", "always"], // Core
      "no-constant-binary-expression": "error", // Core
      "no-cond-assign": "error", // Core

      // C. Functions and scope
      "no-inner-declarations": "warn", // Advanced
      "no-lone-blocks": "warn", // Advanced
      "no-labels": "warn", // Advanced
      "no-extra-bind": "warn", // Advanced
      "no-extra-label": "warn", // Advanced
      "no-extend-native": "error", // Core
      "no-eval": "error", // Core
      "no-implied-eval": "error", // Core
      "no-new-func": "error", // Core
      "no-new-wrappers": "warn", // Advanced
      "no-caller": "warn", // Advanced
      "no-restricted-globals": ["warn", "event", "name", "length"], // Advanced

      // D. Objects, arrays and operators
      "no-prototype-builtins": "error", // Core
      "no-new-object": "warn", // Advanced
      "no-array-constructor": "warn", // Advanced
      "no-sparse-arrays": "error", // Core
      "no-obj-calls": "error", // Core
      "no-param-reassign": ["warn", { props: false }], // Advanced
      "no-sequences": "warn", // Advanced
      "no-bitwise": "off", // Opinionated
      "no-multi-assign": "warn", // Advanced
      "no-nested-ternary": "warn", // Advanced
      "no-unsafe-optional-chaining": "error", // Core
      "no-useless-catch": "warn", // Advanced
      "no-useless-escape": "warn", // Advanced
      "no-useless-concat": "warn", // Advanced
      "no-useless-computed-key": "warn", // Advanced
      "no-useless-rename": "warn", // Advanced
      "object-shorthand": "warn", // Advanced
      "prefer-object-spread": "warn", // Advanced
      "prefer-rest-params": "warn", // Advanced
      "prefer-spread": "warn", // Advanced

      // E. Promises, errors and debugging
      "no-debugger": "error", // Core
      "no-alert": "off", // Opinionated
      "no-console": ["warn", { allow: ["warn", "error"] }], // Advanced
      "no-warning-comments": "off", // Opinionated
      "no-async-promise-executor": "error", // Core
      "require-atomic-updates": "warn", // Advanced
      "require-unicode-regexp": "off", // Opinionated

      // General code quality & complexity
      complexity: ["warn", { max: 15 }], // Advanced
      "max-depth": ["warn", { max: 4 }], // Advanced
      "max-lines": "off", // Opinionated
      "max-lines-per-function": [
        "warn",
        { max: 120, skipBlankLines: true, skipComments: true },
      ], // Advanced
      "max-nested-callbacks": ["warn", { max: 3 }], // Advanced
      "max-params": ["warn", { max: 4 }], // Advanced
      "max-statements": "off", // Opinionated
      "no-lonely-if": "warn", // Advanced
      "no-useless-return": "warn", // Advanced
      "no-unneeded-ternary": "warn", // Advanced
      "no-case-declarations": "error", // Core
      "no-implicit-coercion": "warn", // Advanced
      "no-magic-numbers": "off", // Opinionated
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 05. TYPESCRIPT ENTERPRISE RULES (Type-Checked & Astute)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // TypeScript-safe replacements for JavaScript core rules
      "no-unused-vars": "off",
      "no-undef": "off", // Checked statically by TypeScript compiler
      "no-use-before-define": "off",
      "no-redeclare": "off",
      "no-shadow": "off",
      "no-throw-literal": "off",

      // A. Type safety and unsafe operations
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ], // Core
      "@typescript-eslint/no-use-before-define": ["warn", { functions: false }], // Advanced
      "@typescript-eslint/no-redeclare": "error", // Core
      "@typescript-eslint/no-shadow": "warn", // Advanced
      "@typescript-eslint/no-explicit-any": "error", // Core
      "@typescript-eslint/no-unsafe-assignment": "error", // Core
      "@typescript-eslint/no-unsafe-call": "error", // Core
      "@typescript-eslint/no-unsafe-member-access": "error", // Core
      "@typescript-eslint/no-unsafe-return": "error", // Core
      "@typescript-eslint/no-unsafe-argument": "error", // Core
      "@typescript-eslint/no-unsafe-type-assertion": "warn", // Advanced
      "@typescript-eslint/no-non-null-assertion": "warn", // Advanced
      "@typescript-eslint/no-non-null-asserted-optional-chain": "error", // Core
      "@typescript-eslint/no-extra-non-null-assertion": "error", // Core
      "@typescript-eslint/no-unnecessary-type-assertion": "error", // Core
      "@typescript-eslint/no-unnecessary-condition": "warn", // Advanced
      "@typescript-eslint/no-unnecessary-type-arguments": "warn", // Advanced
      "@typescript-eslint/no-unnecessary-type-constraint": "warn", // Advanced
      "@typescript-eslint/no-unsafe-enum-comparison": "warn", // Advanced
      "@typescript-eslint/no-empty-object-type": "error", // Core
      "@typescript-eslint/no-unsafe-function-type": "error", // Core

      // B. Type declarations and consistency
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ], // Core
      "@typescript-eslint/consistent-type-exports": "warn", // Advanced
      "@typescript-eslint/consistent-type-definitions": "off", // Opinionated
      "@typescript-eslint/consistent-type-assertions": "warn", // Advanced
      "@typescript-eslint/consistent-generic-constructors": "warn", // Advanced
      "@typescript-eslint/no-inferrable-types": "warn", // Advanced
      "@typescript-eslint/no-duplicate-type-constituents": "error", // Core
      "@typescript-eslint/no-redundant-type-constituents": "warn", // Advanced
      "@typescript-eslint/no-duplicate-enum-values": "error", // Core
      "@typescript-eslint/no-mixed-enums": "warn", // Advanced
      "@typescript-eslint/no-namespace": "warn", // Advanced
      "@typescript-eslint/no-wrapper-object-types": "error", // Core

      // C. TypeScript comments and escape hatches
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-expect-error": "allow-with-description",
          "ts-ignore": false,
          "ts-nocheck": false,
          minimumDescriptionLength: 10,
        },
      ], // Core
      "@typescript-eslint/prefer-ts-expect-error": "warn", // Advanced
      "@typescript-eslint/ban-tslint-comment": "warn", // Advanced
      "@typescript-eslint/no-deprecated": "warn", // Advanced

      // D. Promise and asynchronous programming
      "@typescript-eslint/no-floating-promises": "error", // Core
      "@typescript-eslint/no-misused-promises": [
        "error",
        {
          checksVoidReturn: {
            attributes: false, // Allows async event handlers in JSX (e.g. onClick={async () => ...})
          },
        },
      ], // Core
      "@typescript-eslint/await-thenable": "error", // Core
      "@typescript-eslint/require-await": "warn", // Advanced
      "@typescript-eslint/return-await": "off", // Opinionated
      "@typescript-eslint/promise-function-async": "warn", // Advanced
      "@typescript-eslint/prefer-promise-reject-errors": "warn", // Advanced
      "@typescript-eslint/no-meaningless-void-operator": "warn", // Advanced

      // E. Function and interface design
      "@typescript-eslint/explicit-function-return-type": "off", // Opinionated
      "@typescript-eslint/explicit-module-boundary-types": "warn", // Advanced
      "@typescript-eslint/default-param-last": "warn", // Advanced
      "@typescript-eslint/max-params": "off", // Opinionated
      "@typescript-eslint/member-ordering": "off", // Opinionated
      "@typescript-eslint/no-confusing-void-expression": "warn", // Advanced
      "@typescript-eslint/only-throw-error": "error", // Core
      "@typescript-eslint/prefer-function-type": "warn", // Advanced
      "@typescript-eslint/switch-exhaustiveness-check": "error", // Core
      "@typescript-eslint/restrict-plus-operands": "warn", // Advanced
      "@typescript-eslint/restrict-template-expressions": "warn", // Advanced
      "@typescript-eslint/require-array-sort-compare": "error", // Core
      "@typescript-eslint/unbound-method": "warn", // Advanced

      // F. Prefer safer TypeScript patterns
      "@typescript-eslint/prefer-nullish-coalescing": "warn", // Advanced
      "@typescript-eslint/prefer-optional-chain": "warn", // Advanced
      "@typescript-eslint/prefer-as-const": "warn", // Advanced
      "@typescript-eslint/prefer-readonly": "warn", // Advanced
      "@typescript-eslint/prefer-includes": "warn", // Advanced
      "@typescript-eslint/prefer-find": "warn", // Advanced
      "@typescript-eslint/prefer-for-of": "off", // Opinionated
      "@typescript-eslint/prefer-regexp-exec": "warn", // Advanced
      "@typescript-eslint/prefer-string-starts-ends-with": "warn", // Advanced

      // Naming conventions
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: "default",
          format: ["camelCase"],
          leadingUnderscore: "allow",
          trailingUnderscore: "allow",
        },
        {
          selector: "variable",
          format: ["camelCase", "UPPER_CASE", "PascalCase"],
          leadingUnderscore: "allow",
        },
        {
          selector: "function",
          format: ["camelCase", "PascalCase"], // Allows React functional components
        },
        {
          selector: "parameter",
          format: ["camelCase", "PascalCase"],
          leadingUnderscore: "allow",
        },
        {
          selector: "typeLike",
          format: ["PascalCase"],
        },
        {
          selector: "enumMember",
          format: ["PascalCase", "UPPER_CASE"],
        },
        {
          selector: "property",
          format: null, // Flexible for JSON/APIs and database column keys
        },
        {
          selector: "import",
          format: null,
        },
      ], // Core
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 06. REACT & REACT HOOKS SUPPLEMENTS
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{jsx,tsx}"],
    rules: {
      "react/jsx-key": "error", // Core
      "react/no-array-index-key": "warn", // Advanced
      "react/no-unstable-nested-components": "warn", // Advanced
      "react/no-danger": "warn", // Advanced
      "react/no-children-prop": "error", // Core
      "react/no-danger-with-children": "error", // Core
      "react/no-typos": "warn", // Advanced
      "react/no-unused-state": "warn", // Advanced
      "react/no-unused-prop-types": "warn", // Advanced
      "react/no-direct-mutation-state": "error", // Core
      "react/no-access-state-in-setstate": "warn", // Advanced
      "react/jsx-no-useless-fragment": "warn", // Advanced
      "react/self-closing-comp": "warn", // Advanced
      "react/button-has-type": "error", // Core
      "react/void-dom-elements-no-children": "error", // Core

      "react-hooks/rules-of-hooks": "error", // Core
      "react-hooks/exhaustive-deps": "error", // Core
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 07. NEXT.JS SPECIFIC RULES (Fine-Tuning)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      "@next/next/no-html-link-for-pages": "error", // Core
      "@next/next/no-img-element": "error", // Core
      "@next/next/no-async-client-component": "error", // Core
      "@next/next/no-before-interactive-script-outside-document": "error", // Core
      "@next/next/no-css-tags": "warn", // Advanced
      "@next/next/no-document-import-in-page": "error", // Core
      "@next/next/no-duplicate-head": "warn", // Advanced
      "@next/next/no-head-element": "warn", // Advanced
      "@next/next/no-head-import-in-document": "warn", // Advanced
      "@next/next/no-page-custom-font": "warn", // Advanced
      "@next/next/no-script-component-in-head": "warn", // Advanced
      "@next/next/no-sync-scripts": "error", // Core
      "@next/next/no-title-in-document-head": "warn", // Advanced
      "@next/next/google-font-display": "warn", // Advanced
      "@next/next/google-font-preconnect": "warn", // Advanced
      "@next/next/inline-script-id": "warn", // Advanced
      "@next/next/next-script-for-ga": "warn", // Advanced
      "@next/next/no-unwanted-polyfillio": "error", // Core
      "@next/next/no-typos": "warn", // Advanced
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 08. IMPORT & MODULE MANAGEMENT (eslint-plugin-import-x)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      "import-x/no-unresolved": "error", // Core
      "import-x/no-duplicates": "error", // Core
      "import-x/no-self-import": "error", // Core
      "import-x/no-cycle": ["error", { maxDepth: 4 }], // Core
      "import-x/no-named-as-default": "warn", // Advanced
      "import-x/no-named-as-default-member": "warn", // Advanced
      "import-x/no-useless-path-segments": "warn", // Advanced
      "import-x/no-relative-parent-imports": "off", // Opinionated
      "import-x/no-absolute-path": "error", // Core
      "import-x/no-extraneous-dependencies": "error", // Core
      "import-x/no-mutable-exports": "warn", // Advanced
      "import-x/first": "error", // Core
      "import-x/newline-after-import": "warn", // Advanced
      "import-x/exports-last": "off", // Opinionated
      "import-x/no-default-export": "off", // Opinionated (Next.js requires default exports)
      "import-x/prefer-default-export": "off", // Opinionated
      "import-x/order": [
        "error",
        {
          groups: [
            "builtin",
            "external",
            "internal",
            "parent",
            "sibling",
            "index",
          ],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ], // Core
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 09. ARCHITECTURAL BOUNDARIES & NAMING CONVENTIONS
  // ─────────────────────────────────────────────────────────────
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      // Architectural Boundaries (v7 syntax)
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: [
            // App layer may import from app (globals.css, layouts), features, and shared
            {
              from: { element: { type: "app" } },
              allow: {
                to: { element: { type: ["app", "feature", "shared"] } },
              },
            },
            // Feature layer may import from shared and internal files of the SAME feature
            {
              from: { element: { type: "feature" } },
              allow: {
                to: [
                  { element: { type: "shared" } },
                  {
                    element: {
                      type: "feature",
                      featureName: "{{from.featureName}}",
                    },
                  },
                ],
              },
            },
            // Shared layer may only import from shared (never from features or app)
            {
              from: { element: { type: "shared" } },
              allow: { to: { element: { type: "shared" } } },
            },
          ],
        },
      ], // Core
      "boundaries/no-unknown-dependencies": "error", // Core
      "boundaries/no-unknown-files": "warn", // Advanced

      // File & Folder Naming Conventions
      "check-file/filename-naming-convention": [
        "error",
        {
          "**/*.{ts,tsx}": "KEBAB_CASE",
        },
        { ignoreMiddleExtensions: true },
      ], // Core
      "check-file/folder-naming-convention": [
        "error",
        {
          "src/**/": "NEXT_JS_APP_ROUTER_CASE",
        },
      ], // Core
    },
  },

  // Client vs Server Boundary Import Restrictions
  {
    files: [
      "src/**/*.client.{ts,tsx}",
      "src/shared/components/**/*",
      "src/features/*/components/**/*",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features/db", "@/features/db/*"],
              message:
                "Database infrastructure cannot be imported in client components.",
            },
          ],
        },
      ],
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 10. ACCESSIBILITY RULES (eslint-plugin-jsx-a11y)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{jsx,tsx}"],
    rules: {
      "jsx-a11y/alt-text": "error", // Core
      "jsx-a11y/anchor-has-content": "error", // Core
      "jsx-a11y/anchor-is-valid": "error", // Core
      "jsx-a11y/aria-props": "error", // Core
      "jsx-a11y/aria-proptypes": "error", // Core
      "jsx-a11y/aria-unsupported-elements": "error", // Core
      "jsx-a11y/click-events-have-key-events": "error", // Core
      "jsx-a11y/heading-has-content": "error", // Core
      "jsx-a11y/html-has-lang": "error", // Core
      "jsx-a11y/iframe-has-title": "error", // Core
      "jsx-a11y/interactive-supports-focus": "error", // Core
      "jsx-a11y/label-has-associated-control": "error", // Core
      "jsx-a11y/media-has-caption": "warn", // Advanced
      "jsx-a11y/mouse-events-have-key-events": "error", // Core
      "jsx-a11y/no-access-key": "warn", // Advanced
      "jsx-a11y/no-autofocus": "warn", // Advanced
      "jsx-a11y/no-noninteractive-element-interactions": "warn", // Advanced
      "jsx-a11y/no-noninteractive-tabindex": "error", // Core
      "jsx-a11y/no-static-element-interactions": "error", // Core
      "jsx-a11y/role-has-required-aria-props": "error", // Core
      "jsx-a11y/role-supports-aria-props": "error", // Core
      "jsx-a11y/tabindex-no-positive": "error", // Core
      "jsx-a11y/control-has-associated-label": "error", // Core
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 11. SECURITY RULES (eslint-plugin-security)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    rules: {
      "security/detect-eval-with-expression": "error", // Core
      "security/detect-non-literal-regexp": "warn", // Advanced
      "security/detect-unsafe-regex": "warn", // Advanced
      "security/detect-object-injection": "off", // Intentionally off (generates noise with typed objects)
      "security/detect-pseudoRandomBytes": "error", // Core
      "security/detect-possible-timing-attacks": "warn", // Advanced
      "security/detect-bidi-characters": "warn", // Advanced
      "security/detect-non-literal-fs-filename": "warn", // Advanced
      "security/detect-child-process": "warn", // Advanced
      "security/detect-non-literal-require": "warn", // Advanced
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 12. CODE DUPLICATION & COMPLEXITY (eslint-plugin-sonarjs)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      "sonarjs/no-duplicate-string": ["warn", { threshold: 4 }], // Advanced
      "sonarjs/no-identical-functions": "warn", // Advanced
      "sonarjs/no-identical-conditions": "warn", // Advanced
      "sonarjs/no-collapsible-if": "warn", // Advanced
      "sonarjs/no-redundant-jump": "warn", // Advanced
      "sonarjs/no-same-line-conditional": "off", // Opinionated
      "sonarjs/cognitive-complexity": ["warn", 20], // Advanced
      "sonarjs/no-nested-switch": "warn", // Advanced
      "sonarjs/no-gratuitous-expressions": "warn", // Advanced
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 13. ESLINT SUPPRESSION RULES (eslint-plugin-eslint-comments)
  // ─────────────────────────────────────────────────────────────
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      "eslint-comments/no-unlimited-disable": "error", // Core
      "eslint-comments/require-description": "error", // Core
      "eslint-comments/no-unused-disable": "error", // Core
      "eslint-comments/no-use": "off", // Advanced (disabled to allow legitimate documented overrides)
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 14. NODE.JS & SERVER ENVIRONMENT (eslint-plugin-n)
  // ─────────────────────────────────────────────────────────────
  {
    files: [
      "scripts/**/*.{js,ts}",
      "*.config.{js,mjs,ts}",
      "src/features/db/**/*.{js,ts}",
    ],
    plugins: { n },
    rules: {
      "n/no-process-exit": "warn", // Advanced
      "n/no-path-concat": "warn", // Advanced
      "n/no-new-require": "warn", // Advanced
      "n/prefer-node-protocol": "warn", // Advanced
      "n/no-deprecated-api": "warn", // Advanced
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 15. TESTING-SPECIFIC RULES (Vitest, Playwright, Testing Library)
  // ─────────────────────────────────────────────────────────────
  {
    files: [
      "**/*.test.{ts,tsx,js,jsx}",
      "**/*.spec.{ts,tsx,js,jsx}",
      "**/__tests__/**/*.{ts,tsx,js,jsx}",
    ],
    plugins: {
      vitest,
      playwright,
      "testing-library": testingLibrary,
    },
    rules: {
      // Vitest
      "vitest/no-focused-tests": "error", // Core
      "vitest/no-disabled-tests": "warn", // Advanced
      "vitest/expect-expect": "warn", // Advanced
      "vitest/valid-expect": "error", // Core
      "vitest/no-standalone-expect": "warn", // Advanced
      "vitest/no-identical-title": "warn", // Advanced
      "vitest/no-conditional-expect": "warn", // Advanced
      "vitest/valid-title": "warn", // Advanced

      // Playwright
      "playwright/no-focused-test": "error", // Core
      "playwright/no-skipped-test": "warn", // Advanced
      "playwright/valid-expect": "error", // Core
      "playwright/no-conditional-expect": "warn", // Advanced
      "playwright/no-page-pause": "error", // Core
      "playwright/no-wait-for-timeout": "warn", // Advanced
      "playwright/no-force-option": "warn", // Advanced

      // React Testing Library
      "testing-library/await-async-queries": "error", // Core
      "testing-library/no-debugging-utils": "warn", // Advanced
      "testing-library/no-node-access": "warn", // Advanced
      "testing-library/no-container": "warn", // Advanced
      "testing-library/prefer-screen-queries": "warn", // Advanced
      "testing-library/no-wait-for-side-effects": "error", // Core

      // Test relaxations
      "no-console": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 16. PRETTIER COMPATIBILITY (Must come last to disable conflicts)
  // ─────────────────────────────────────────────────────────────
  prettier,
]);

export default eslintConfig;
