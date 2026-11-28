import idlJson from './idl/sealed_swarm.json';
import type { SealedSwarm } from './idl/sealed_swarm';

export type { SealedSwarm };
export const IDL = idlJson as SealedSwarm;
export const PROGRAM_ADDRESS: string = idlJson.address;
