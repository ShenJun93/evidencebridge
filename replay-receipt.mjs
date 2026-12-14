import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {replay} from './reference-evidence.mjs';
try{
  if(process.argv.length!==3)throw Error('Usage: node replay-receipt.mjs receipt.json');
  const receipt=JSON.parse(await readFile(process.argv[2],'utf8'));
  const computed=replay(receipt);
  const matches=isDeepStrictEqual(computed,receipt);
  console.log(JSON.stringify({matches,status:computed.status,alignment:computed.alignment.status,scope:'Recomputes declared inputs; does not authenticate sources or inputs.'}));
  if(!matches)process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=1;}
