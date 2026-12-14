// Suggested questions use the runtime's normal user-controlled send path.
const buttons=[...document.querySelectorAll('#eb-questions button')];
for(const button of buttons)button.addEventListener('click',()=>{
  const input=document.querySelector('#ns-input'),send=document.querySelector('#ns-send');
  if(!input||!send||send.disabled||document.querySelector('.ns-inputbar')?.dataset.turnActive==='true')return;
  input.value=button.dataset.query;
  input.focus();
  send.click();
});
