let receipt={status:'not_run',difference:null};
export function saveComparison(value){receipt=structuredClone(value);}
export function readComparison(){return structuredClone(receipt);}
