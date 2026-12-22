// A single scrolling region inside the modal. Fixed body locking also covers iOS
// versions that ignore overflow:hidden on the root while a dialog is open.
export function profileScrollLock(win,doc){
 let position=null;
 return {
  lock(){
   if(position)return;
   position={x:win.scrollX,y:win.scrollY};
   doc.body.style.setProperty('--profile-offset',-position.y+'px');
   doc.documentElement.classList.add('profile-open');
  },
  unlock(){
   if(!position)return;
   const restore=position;position=null;
   doc.documentElement.classList.remove('profile-open');
   doc.body.style.removeProperty('--profile-offset');
   win.scrollTo(restore.x,restore.y);
  },
  get locked(){return position!==null}
 };
}
// Do not call Element.scrollIntoView inside the dialog: it may scroll ancestors,
// including the document. Compute the offset against the actual scrolling region.
export function scrollProfileTo(container,target){
 if(!container||!target||!container.contains(target))return false;
 const offset=target.getBoundingClientRect().top-container.getBoundingClientRect().top+container.scrollTop;
 const shortcuts=container.querySelector?.('.profile-shortcuts');
 const pinned=shortcuts&&container.ownerDocument?.defaultView?.getComputedStyle(shortcuts)?.position;
 const sticky=(pinned&&pinned!=='sticky'&&pinned!=='fixed')?0:shortcuts?.getBoundingClientRect().height||0;
 container.scrollTo({top:Math.max(0,offset-12-sticky),behavior:'auto'});
 return true;
}
