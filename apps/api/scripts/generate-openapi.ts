import { writeFileSync } from 'node:fs';
import app from '../src/main';
import { buildOpenApi } from '../src/common/openapi';

const document = buildOpenApi(app.routes);
writeFileSync(new URL('../openapi.json', import.meta.url), `${JSON.stringify(document, null, 2)}\n`);
console.log(`openapi.json: ${Object.keys(document.paths).length} paths`);
