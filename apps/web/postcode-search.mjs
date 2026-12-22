import {isPostcode,isPostcodePrefix,postcodeConstituencies} from './reader-model.mjs?v=2.2.5&ui=11';

// Shared by the home and MP pages. Never add a raw postcode to a link or analytics event.
export function bindPostcodeSearch({input,status,results,onResults=()=>{},onSelect,onText=()=>{},button,areaButton}){
 const idle='Search by name, party or place. Postcode lookups use Postcodes.io, not analytics.';
 let timer,controller,sequence=0;
 const clear=()=>{if(areaButton)areaButton.hidden=!/^[A-Za-z]{1,2}$/.test(input.value.trim());clearTimeout(timer);controller?.abort();sequence++;results.replaceChildren();results.hidden=true;status.textContent=idle;onResults(null)};
 const lookup=async({explicit=false,submit=false}={})=>{
  const q=input.value.trim();
  if(!isPostcode(q)&&!isPostcodePrefix(q,explicit)){if(submit)onText();return}
  const n=++sequence;clearTimeout(timer);controller?.abort();controller=new AbortController();const currentController=controller;
  results.replaceChildren();results.hidden=true;status.textContent='Finding constituencies…';
  onResults([]);
  const timeout=setTimeout(()=>currentController.abort(),8000);
  try{
   const found=await postcodeConstituencies(q,{signal:currentController.signal,allowArea:explicit});
   if(n!==sequence||input.value.trim()!==q)return;
   status.textContent=found.exact?'Current constituency found. Earlier boundaries may differ.':'Possible current constituencies from '+(found.limited?'the first 100 matching postcodes (more may exist)':'matching postcodes')+'. Add more characters to narrow the list.';
   for(const seat of found.seats){
    const b=document.createElement('button');b.type='button';b.className='secondary postcode-choice';b.textContent=seat+' →';b.onclick=()=>onSelect(seat);results.append(b);
   }
   results.hidden=false;onResults(found.seats,found.exact);
   if(submit&&found.exact&&found.seats.length===1)onSelect(found.seats[0]);
  }catch(err){if(n===sequence){status.textContent=err.name==='AbortError'?'Postcode lookup timed out. Try again.':err.message;onResults([])}}finally{clearTimeout(timeout)}
 };
 const update=()=>{clear();if(areaButton)areaButton.hidden=!/^[A-Za-z]{1,2}$/.test(input.value.trim());if(isPostcodePrefix(input.value)){status.textContent='Finding constituencies…';onResults([]);timer=setTimeout(()=>lookup(),350)}};
 input.addEventListener('input',update);
 if(button)button.addEventListener('click',()=>{if(isPostcodePrefix(input.value))lookup({submit:true});else onText()});
 if(areaButton)areaButton.addEventListener('click',()=>lookup({explicit:true,submit:true}));
 if(input.form)input.form.addEventListener('submit',e=>{
  if(isPostcodePrefix(input.value)){e.preventDefault();lookup({submit:true})}
 });
 else input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(isPostcodePrefix(input.value))lookup({submit:true});else onText()}});
 return {clear,update,lookup};
}
