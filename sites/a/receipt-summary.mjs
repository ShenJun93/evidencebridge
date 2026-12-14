// Human-readable view of the existing receipt, not a second calculation.
export function renderSummary(host,receipt){
  host.replaceChildren();
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
  const labels={not_run:'Ready to compare',pending_approval:'Waiting for your approval',cancelled:'Comparison cancelled',incompatible:'Not directly comparable',unverified:'Insufficient evidence',comparable:'Declared metadata matches'};
  host.dataset.state=receipt.status;
  host.append(el('h3',labels[receipt.status]||'Comparison unavailable'));
  if(receipt.status==='incompatible')host.append(el('p','No numeric difference reported. The sources use different measurement definitions.'));
  if(receipt.status==='comparable')host.append(el('p','Difference (first minus second): '+String(receipt.difference)+' '+(receipt.sources?.[0]?.metadata?.unit||'')));
  if(receipt.status==='unverified')host.append(el('p','A direct comparison is not supported by the available evidence.'));
  if(receipt.sources?.length){
    host.append(el('h4','Original published values — each on its own baseline'));
    const grid=el('div','');grid.className='eb-source-grid';
    for(const source of receipt.sources){
      const card=el('article','');card.append(el('h4',source.publisher||'Unknown publisher'),el('p',String(source.value??'Unknown')+' '+(source.metadata?.unit||'')));
      if(source.metadata?.baseline)card.append(el('p','Baseline: '+source.metadata.baseline));
      try{const url=new URL(source.source);if(url.protocol==='https:'){const a=el('a','Original source');a.href=url.href;a.rel='noopener noreferrer';a.target='_blank';card.append(a)}}catch{}
      grid.append(card);
    }
    host.append(grid);
  }
  if(receipt.conflicts?.length){
    const list=el('ul','');
    for(const c of receipt.conflicts)list.append(el('li',c.field+': '+c.left+' vs '+c.right));
    host.append(el('h4','Why the comparison is blocked'),list);
  }
  if(receipt.alignment?.status==='reference_aligned'){
    host.append(el('h4','Published common reference — not a conversion'));
    for(const pair of receipt.alignment.references){
      host.append(el('p','Baseline: '+pair.baseline));
      const line=el('ul','');
      for(const v of pair.values)line.append(el('li',v.publisher+': '+(v.approximate?'approximately ':'')+v.value+' '+(receipt.sources?.[0]?.metadata?.unit||'')));
      host.append(line);
    }
    host.append(el('p',receipt.alignment.reason));
  }
  if(receipt.unknown?.length)host.append(el('p','Missing or unresolved metadata: '+receipt.unknown.map(x=>x.field).join(', ')));
  if(receipt.claim)host.append(el('small',receipt.claim));
}

