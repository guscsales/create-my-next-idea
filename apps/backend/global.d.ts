// Minimal Bun runtime typings the backend relies on until @types/bun is added
// as a devDependency. `import.meta.main` is true only when a module is the
// process entrypoint (`bun src/index.ts`), which is how index.ts guards
// `.listen()` so importing the app in tests never binds a port.
interface ImportMeta {
  readonly main: boolean;
}
