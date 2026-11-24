// Anatomy is a build-time tool; set ANATOMY_DIR to its pinned checkout.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const kit = await import(pathToFileURL(resolve(process.env.ANATOMY_DIR || '/tmp/blog-anatomy-20261102', 'kit/iso-kit.mjs')))
const p = { origin: [180, 125], scale: 1, azimuth: 45, elevation: 30 }
const solid = (plan, z, height, tone) => kit.solidSvg(kit.slabOf(plan, z, height, p, 4, 0.4), { tone })
const base = { x: -100, y: -55, w: 200, d: 110, r: 4 }
const rail = { x: -80, y: -8, w: 160, d: 16, r: 2 }
const carriage = { x: -32, y: -22, w: 40, d: 44, r: 3 }
const license = readFileSync(new URL('./anatomy-license.txt', import.meta.url), 'utf8')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" role="img" aria-labelledby="title"><!-- Generated using Anatomy iso-kit.\n${license}--><title id="title">参数调节台示意</title><style>.iso-solid{stroke:#59757c;stroke-width:1;stroke-linejoin:round}.iso-fill{fill:#c8dddb}.iso-top{fill:#e4f0ed}.iso-shade{fill:#aecdc8}.iso-line{fill:none}.iso-edge{stroke:#59757c}.iso-crease{stroke:#6f8e8b;stroke-width:.6}.iso-bevel{stroke:#f8ffff;stroke-width:.8}</style>${solid(base, -10, 10, 'mid')}${solid(rail, 0, 3, 'mid')}${solid(carriage, 3, 8, 'hi')}</svg>`
writeFileSync(new URL('../../public/ai/foundations/parameter-instrument.svg', import.meta.url), svg)
