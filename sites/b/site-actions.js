import {record} from './record.js';
import {readComparison} from './comparison-receipt.mjs';
export const readDefinition=()=>({name:'get_record',description:'Read the attributed dataset snapshot and its metadata. Check whether synthetic is true. Changes nothing.',effect:'read',inputSchema:{type:'object',properties:{},additionalProperties:false},execute:()=>({...record})});
export function registerActions(actions){actions.register(readDefinition());actions.register({name:'get_comparison',description:'Read the exact last visitor-approved comparison receipt; not_run or cancelled means there is no approved comparison. Does not trigger a peer call.',effect:'read',availability:'local-only',inputSchema:{type:'object',properties:{},additionalProperties:false},execute:readComparison})}
