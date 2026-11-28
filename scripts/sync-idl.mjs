// Copies the Anchor IDL and generated types into packages/core so runner and web share one source.
import { copyFileSync, mkdirSync } from 'node:fs';

const out = 'packages/core/src/idl';
mkdirSync(out, { recursive: true });
copyFileSync('target/idl/sealed_swarm.json', `${out}/sealed_swarm.json`);
copyFileSync('target/types/sealed_swarm.ts', `${out}/sealed_swarm.ts`);
console.log(`IDL synced to ${out}`);
