// Renderiza equacoes TeX para HTML KaTeX. Le JSON do stdin, escreve JSON no stdout.
import { renderToString } from 'katex';
import fs from 'fs';

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const out = input.map((tex) => renderToString(tex, {
  displayMode: true,
  throwOnError: false,
  strict: false,
  trust: false,
}));
process.stdout.write(JSON.stringify(out));
