import { register } from "node:module";

register(new URL("./test-resolve-hook.mjs", import.meta.url));
