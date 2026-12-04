(()=>{
const keys=['ai-learning-prototype-v1','learnai-progress-v04','learnai-analytics-v05','learnai-last-lesson'],activeKey='lai-cloud-active-v1',prefix='lai-cloud-cache-v1:';
let subject=null;try{subject=sessionStorage.getItem(activeKey)}catch{}
const base=s=>prefix+encodeURIComponent(s)+':';
const normalize=o=>Object.fromEntries(keys.filter(k=>typeof o?.[k]==='string').map(k=>[k,o[k]]));
function snap(s){const out={};for(const k of keys){const v=s?sessionStorage.getItem(base(s)+k):localStorage.getItem(k);if(v!==null)out[k]=v}return out}
function meta(s){try{return JSON.parse(sessionStorage.getItem(base(s)+'meta')||'{}')}catch{return {}}}
function setMeta(s,m){sessionStorage.setItem(base(s)+'meta',JSON.stringify(m))}
function stage(s,data,revision,dirty=false){if(typeof s!=='string'||!s||s.length>256)throw Error('Invalid account');const clean=normalize(data);for(const k of keys){const v=clean[k];if(typeof v==='string')sessionStorage.setItem(base(s)+k,v);else sessionStorage.removeItem(base(s)+k)}setMeta(s,{revision,dirty});sessionStorage.setItem(activeKey,s);subject=s}
function leave(s){sessionStorage.removeItem(activeKey);if(s){for(const k of [...keys,'meta'])sessionStorage.removeItem(base(s)+k)}subject=null}
function park(){sessionStorage.removeItem(activeKey);subject=null}
window.learnAIStore={getItem(k){return subject&&keys.includes(k)?sessionStorage.getItem(base(subject)+k):localStorage.getItem(k)},setItem(k,v){if(!subject||!keys.includes(k)){localStorage.setItem(k,v);return}const value=String(v),path=base(subject)+k;if(sessionStorage.getItem(path)===value)return;sessionStorage.setItem(path,value);setMeta(subject,{...meta(subject),dirty:true});window.dispatchEvent(new Event('lai-cloud-change'))}};
window.learnAICloud={keys,get subject(){return subject},snap,meta,setMeta,stage,leave,park,normalize};
})();