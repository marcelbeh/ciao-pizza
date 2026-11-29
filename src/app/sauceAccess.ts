import type { SauceState } from '../core/sauce/model';
import type { SauceRepository } from '../infrastructure/storage/sauceRepository';
export interface SauceAccess {state:SauceState|null;error:string;repository:SauceRepository;busy:boolean;run:(task:()=>Promise<SauceState>)=>Promise<void>;editingChanged:(editing:boolean)=>void}
