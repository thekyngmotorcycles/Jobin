import {copyFileSync,mkdirSync} from "node:fs";

const output=new URL("../dist/jcard-optics/",import.meta.url);
mkdirSync(output,{recursive:true});
const binary=new URL(import.meta.resolve("canvaskit-wasm/full").replace(/\.js$/,".wasm"));
copyFileSync(binary,new URL("skia-2.2.12.wasm",output));
