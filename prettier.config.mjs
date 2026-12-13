/** @type {import('prettier').Config} */
const config = {
  // General formatting
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  endOfLine: "lf",

  // JavaScript and TypeScript
  semi: true,
  singleQuote: true,
  quoteProps: "as-needed",
  trailingComma: "all",
  arrowParens: "always",
  bracketSpacing: true,
  objectWrap: "preserve",

  // JSX and HTML
  jsxSingleQuote: false,
  bracketSameLine: false,
  singleAttributePerLine: false,
  htmlWhitespaceSensitivity: "css",

  // Markdown
  proseWrap: "preserve",

  // Embedded languages
  embeddedLanguageFormatting: "auto",

  // Formatting pragmas
  requirePragma: false,
  insertPragma: false,
  checkIgnorePragma: false,

  // Experimental formatting
  experimentalTernaries: false,
  experimentalOperatorPosition: "end",

  // Plugins
  plugins: ["prettier-plugin-tailwindcss"],

  // Tailwind class sorting
  tailwindFunctions: ["cn", "clsx", "cva"],
};

export default config;
