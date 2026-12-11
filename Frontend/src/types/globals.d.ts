// Ambient type declarations for side-effect and module imports that have no
// bundled types in this project. Next.js handles CSS at build time via its
// webpack config, but `tsc --noEmit` needs these declarations to type-check
// imports like `import "./globals.css"` without a per-line `@ts-ignore`.
declare module "*.css";
