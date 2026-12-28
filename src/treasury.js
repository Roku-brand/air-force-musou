export const branches=['air','sea','land'];
export const corps={
  air:{name:'空軍',hq:2,label:'航空機',suffix:'機',price:100e8},
  sea:{name:'海軍',hq:13,label:'艦船',suffix:'隻',price:800e8},
  land:{name:'陸軍',hq:23,label:'砲台',suffix:'基',price:30e8}
};
export function yen(n){
  const part=(v,unit)=>v?v.toLocaleString('ja-JP')+unit:'';
  return (part(Math.floor(n/1e12),'兆')+part(Math.floor(n/1e8)%10000,'億')+
    part(Math.floor(n/1e4)%10000,'万')+part(n%10000,'')||'0')+'円';
}
export const compactYen=n=>yen(n>=1e8?Math.floor(n/1e8)*1e8:n);
// Largest remainders preserve every yen, including for a zero-share service.
function divide(amount,weights){
  const sum=weights.reduce((a,b)=>a+b,0);
  const base=Math.floor(amount/sum),rest=amount%sum;
  const parts=weights.map(n=>base*n+Math.floor(rest*n/sum));
  const order=weights.map((n,i)=>({i,r:rest*n%sum})).sort((a,b)=>b.r-a.r);
  for(let i=0,left=amount-parts.reduce((a,b)=>a+b,0);i<left;i++)parts[order[i].i]++;
  return parts;
}
export function initFunds(a){
  const f=a.forces;
  if(f.funds)return;
  const original=f.orders[0];
  const weights=original?.length===3&&original.some(n=>n>0)?original:[40,35,25];
  f.orders[0]=divide(100,weights);
  delete f.budget;
  f.funds={air:0,sea:0,land:0};
  credit(a,a.cash??0);
  delete a.cash;
}
export const totalFunds=a=>branches.reduce((s,b)=>s+a.forces.funds[b],0);
export function credit(a,amount){
  const shares=divide(amount,a.forces.orders[0]);
  branches.forEach((b,i)=>a.forces.funds[b]+=shares[i]);
  return shares;
}
export function spend(a,b,cost){
  const f=a.forces.funds;
  if(!branches.includes(b)||!Number.isSafeInteger(cost)||cost<=0||f[b]<cost)return false;
  f[b]-=cost;
  return true;
}
export function procure(a,b,count,grade){
  if(!branches.includes(b)||grade<14||(grade<17&&a.branch!==b)||!Number.isSafeInteger(count)||count<1||count>100)return false;
  if(!spend(a,b,count*corps[b].price))return false;
  a.forces[b]+=count;
  return true;
}
