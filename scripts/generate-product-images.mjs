// Generates the lightweight SVG illustrations of the seeded products.
// Usage: node scripts/generate-product-images.mjs
import { mkdirSync, writeFileSync } from 'node:fs'

const OUT = new URL('../frontend/public/images/products/', import.meta.url)

const ink = '#16202e'
const draw = (shape) =>
  `<g fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${shape}</g>`

/** [slug, background from, background to, drawing] */
const PRODUCTS = [
  ['headphones', '#c8f169', '#8fd3a0', '<path d="M130 170v-20a70 70 0 0 1 140 0v20"/><rect x="112" y="165" width="36" height="60" rx="14" fill="#16202e"/><rect x="252" y="165" width="36" height="60" rx="14" fill="#16202e"/>'],
  ['earbuds', '#ffd9a8', '#ff9f80', '<circle cx="160" cy="130" r="26" fill="#16202e"/><path d="M160 156v54"/><circle cx="240" cy="130" r="26" fill="#16202e"/><path d="M240 156v54"/>'],
  ['speaker', '#b9d4ff', '#7fa8f5', '<rect x="140" y="70" width="120" height="170" rx="22"/><circle cx="200" cy="180" r="30"/><circle cx="200" cy="112" r="10" fill="#16202e"/>'],
  ['smartwatch', '#e3d0ff', '#b79cf2', '<rect x="150" y="100" width="100" height="100" rx="24"/><path d="M170 100l8-40h44l8 40M170 200l8 40h44l8-40M200 130v22l14 10"/>'],
  ['fitness-band', '#aeeedd', '#63cdb4', '<rect x="165" y="50" width="70" height="200" rx="35"/><rect x="178" y="110" width="44" height="80" rx="12" fill="#16202e"/>'],
  ['keyboard', '#ffe89a', '#f5c04a', '<rect x="80" y="105" width="240" height="100" rx="14"/><path d="M112 138h8M148 138h8M184 138h8M220 138h8M256 138h8M288 138h1M130 172h140"/>'],
  ['mouse', '#ffc9d6', '#f58aa5', '<rect x="150" y="65" width="100" height="170" rx="50"/><path d="M200 65v60M200 96v16"/>'],
  ['power-bank', '#c5f0ff', '#74c8ec', '<rect x="145" y="55" width="110" height="190" rx="18"/><path d="M212 105l-28 48h32l-28 48"/>'],
  ['backpack', '#d6e6b5', '#9fc26b', '<path d="M165 95V80a35 35 0 0 1 70 0v15"/><rect x="125" y="95" width="150" height="150" rx="34"/><rect x="160" y="165" width="80" height="48" rx="10"/>'],
  ['lamp', '#fff0b3', '#ffcf5c', '<path d="M165 80h70l30 80H135zM200 160v70M160 235h80"/>'],
  ['coffee-maker', '#e8d5c4', '#c59f7f', '<path d="M125 70h150v40H125zM150 110v130h100V110M250 140h20a14 14 0 0 1 0 50h-20"/><rect x="170" y="180" width="60" height="50" rx="8" fill="#16202e"/>'],
  ['camera', '#d5d9e0', '#9aa5b5', '<path d="M155 95l14-25h62l14 25"/><rect x="95" y="95" width="210" height="140" rx="20"/><circle cx="200" cy="165" r="38"/><circle cx="200" cy="165" r="12" fill="#16202e"/>'],
]

mkdirSync(OUT, { recursive: true })
for (const [slug, from, to, shape] of PRODUCTS) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
    `<rect width="400" height="300" fill="url(#g)"/>${draw(shape)}</svg>\n`
  writeFileSync(new URL(`${slug}.svg`, OUT), svg)
}
console.log(`Generated ${PRODUCTS.length} images`)
