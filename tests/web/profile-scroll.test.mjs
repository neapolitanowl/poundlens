import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {profileScrollLock,scrollProfileTo} from '../../apps/web/profile-scroll.mjs';
test('modal background lock is idempotent and restores original page position',()=>{
 const changes=[],styles=new Map(),classes=new Set();
 const win={scrollX:0,scrollY:847,scrollTo:(x,y)=>changes.push([x,y])};
 const doc={body:{style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)}},documentElement:{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}}};
 const lock=profileScrollLock(win,doc);
 lock.lock();assert.equal(styles.get('--profile-offset'),'-847px');assert.ok(classes.has('profile-open'));
 win.scrollY=0;lock.lock();assert.equal(styles.get('--profile-offset'),'-847px');
 lock.unlock();lock.unlock();assert.deepEqual(changes,[[0,847]]);assert.equal(lock.locked,false);assert.equal(classes.size,0);assert.equal(styles.size,0);
});
test('profile shortcut scrolls only its own content and does not scroll the page',()=>{
 const calls=[],target={getBoundingClientRect:()=>({top:650})};
 const container={contains:t=>t===target,scrollTop:300,getBoundingClientRect:()=>({top:100}),scrollTo:options=>calls.push(options)};
 assert.equal(scrollProfileTo(container,target),true);assert.deepEqual(calls,[{top:838,behavior:'auto'}]);assert.equal(scrollProfileTo(container,{}),false);assert.equal(calls.length,1);
});
test('profile markup and CSS use a clipped dialog, a bounded inner scroll region and full viewport on mobile',()=>{
 const css=readFileSync(new URL('../../apps/web/style.css',import.meta.url),'utf8');
 const app=readFileSync(new URL('../../apps/web/app.mjs',import.meta.url),'utf8');
 assert.match(css,/#profile\[open\]\{[^}]*display:flex[^}]*overflow:hidden/);
 assert.match(css,/#profile-content\{[^}]*min-height:0[^}]*overflow-y:auto[^}]*overscroll-behavior-y:contain/);
 assert.match(css,/html\.profile-open body\{position:fixed/);
 assert.match(css,/#profile\[open\]\{inset:0[^}]*height:100dvh/);
 assert.match(app,/modalScroll\.lock\(\)/);assert.match(app,/modalScroll\.unlock\(\)/);
 assert.match(app,/profileJump\(\$\('profile-claims'\)\)/);
});
