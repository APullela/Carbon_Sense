/**
 * The first picture. This text runs in the page's head, before anything else has loaded, and draws the road, its stripes and the sky
 * for this exact window. It uses the same bend and camera as the ride, so when the real thing takes over nothing moves.
 */
export const FIRST = `(function(){if(location.pathname!=='/')return;try{var d=document.documentElement,f=null;try{f=localStorage.getItem('cs-view')}catch(e){}
var rm=matchMedia('(prefers-reduced-motion: reduce)').matches,sd=navigator.connection&&navigator.connection.saveData;
if(f==='flat'||((rm||sd)&&f!=='ride')||location.search.indexOf('flat')>0){d.dataset.view='flat';return}
var g=document.createElement('canvas').getContext('webgl2');if(!g){d.dataset.view='flat';d.dataset.no3d='';return}var x=g.getExtension('WEBGL_lose_context');x&&x.loseContext();
d.dataset.view='wait';setTimeout(function(){if(d.dataset.view==='wait')d.dataset.view='flat'},9000);
window.__first=function(el){var W=d.clientWidth,H=innerHeight,G=W/H<.8?Math.min(H,Math.max(W*1.5,H*.62)):Math.min(H,W*.75),t=Math.tan(Math.PI/8),A=88*Math.PI/180;
function P(x,s){var F=2*G,R=.6*G,o=Math.max(0,s-F),a=Math.min(o/R,A),r=Math.max(0,o-a*R),z=-(Math.min(s,F)+R*Math.sin(a)+r*Math.cos(a)),y=R*(1-Math.cos(a))+r*Math.sin(a);
var dy=y-1.036*G,dz=z-.795*G,L=Math.hypot(1.036,1.795),c=1.795/L,n=1.036/L,v=dy*c-dz*n,w=-dz*c-dy*n;return[(x/w/t*H/2+W/2).toFixed(1),(H/2-v/w/t*H/2).toFixed(1)]}
function strip(a,b,s0,s1){var l=[],r=[],i,N=Math.ceil((s1-s0)/(G*.05));for(i=0;i<=N;i++){var s=s0+(s1-s0)*i/N;l.push(P(a,s).join());r.unshift(P(b,s).join())}return l.concat(r).join(' ')}
var h=(new Date().getUTCHours()+19)%24,n=h<7||h>16,c=n?['#0b3539','#4f6a3f','#33527c','#c9b6a4','#8f2f20','#22376f']:['#0f4b50','#86a552','#5b80a4','#fff3dc','#c8402a','#8fc6e6'];el.style.background=c[5];
var o='';for(var q=-1;q<2;q+=2){var e=W/2+16;o+='<polygon fill="'+c[2]+'" points="'+strip(q*e,q*(e+H*1.05),-.02*G,6*G)+'"/><polygon fill="'+c[1]+'" points="'+strip(q*e,q*(e+H*.62),-.02*G,6*G)+'"/>'}
o+='<polygon fill="'+c[0]+'" points="'+strip(-W/2,W/2,-.02*G,6*G)+'"/>';
for(var y=Math.floor((H-6*G)/48)*48;y<H+48;y+=48)for(q=-1;q<2;q+=2){var a=q<0?-W/2-16:W/2;o+='<polygon fill="'+((((y/48)%2)+2)%2?c[3]:c[4])+'" points="'+strip(a,a+16,H-y-48,H-y)+'"/>'}
el.innerHTML='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">'+o+'</svg>'}}catch(e){document.documentElement.dataset.view='flat'}})();`;
