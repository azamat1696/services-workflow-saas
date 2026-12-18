import nextConfig from "eslint-config-next";

const config = Array.isArray(nextConfig) ? nextConfig : [nextConfig];

const eslintConfig = [
  ...config,
  {
    ignores: [".next/**", "playwright-report/**", "test-results/**", "next-env.d.ts"],
  },
];

export default eslintConfig;
