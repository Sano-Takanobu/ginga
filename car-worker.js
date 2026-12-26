// Builds the carriage off the main thread, so the book never stutters while it is being read.
import { build } from './car.js';
const g = build(), light = new Uint8Array(await (await fetch('./assets/light.bin')).arrayBuffer());
if (light.length !== g.n * 4) throw Error('light.bin does not match car.js: run tools/bake.mjs');
postMessage({ ...g, light, boxes: null }, [g.pos.buffer, g.nor.buffer, g.mat.buffer, g.idx.buffer, light.buffer]);
