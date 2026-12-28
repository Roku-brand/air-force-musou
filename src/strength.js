// Rows are equipment classes, columns are immediately subordinate commands.
export const catalog={
  air:[['F-35A',24,'f35'],['F-15',20,'eagle'],['F-07',16,'falcon'],['B-2',4,'b2'],['X-01',8,'shade']],
  sea:[['航空母艦',3],['巡洋艦',5],['駆逐艦',12],['護衛艦',10],['補給艦',6]],
  land:[['高射砲',18],['地対空ミサイル',12],['沿岸砲',8],['対艦ミサイル',6],['レーダー施設',4]]
};
export const tactics={
  shape:['分散','楔形','横隊','縦隊'],
  mission:['自由交戦','護衛','制空','対地攻撃'],
  stance:['標準','積極','慎重'],
  reinforce:['即時','半数損失時','補充なし']
};
export const sum=values=>values.reduce((n,x)=>n+x,0);
export const column=(matrix,i)=>matrix.map(row=>row[i]);
export const totals=matrix=>matrix[0].map((_,j)=>sum(column(matrix,j)));
export function fit(values,limit){
  const total=sum(values);
  if(total<=limit)return values.slice();
  const scaled=values.map(n=>n*limit/total),out=scaled.map(Math.floor);
  const priority=scaled.map((n,i)=>({i,f:n-out[i]})).sort((a,b)=>b.f-a.f);
  for(let i=0,left=limit-sum(out);i<left;i++)out[priority[i].i]++;
  return out;
}
// Round proportional shares against what is still available, never creating equipment.
export function distribute(pool,limits,priority=[]){
  const rows=pool.map(()=>limits.map(()=>0)),left=pool.slice();
  limits.forEach((limit,j)=>{
    let needed=limit;
    for(const i of priority){
      const n=Math.min(needed,left[i]);
      rows[i][j]=n;left[i]-=n;needed-=n;
    }
    fit(left,needed).forEach((n,i)=>{rows[i][j]+=n;left[i]-=n});
  });
  return rows;
}
export function inventory(f,branch,budgetLimit){
  const stock=catalog[branch].map(([,n],i)=>n-(branch==='sea'&&i===0?1:0));
  return fit(stock,budgetLimit);
}
export function allocation(f,id,pool,limits){
  const saved=f.matrices?.[id];
  if(!saved)return distribute(pool,limits);
  return saved.map((row,i)=>fit(row,pool[i]));
}
export function inRepair(f,id){
  const repair=f.repairs?.[id];
  return repair?.until>Date.now()?repair.counts:[];
}
export function readiness(f,id,pool){
  const down=inRepair(f,id);
  return pool.map((n,i)=>Math.max(0,n-(down[i]||0)));
}
export function policy(f,id){
  const saved=f.tactics?.[id];
  return Object.fromEntries(Object.entries(tactics).map(([k,values])=>[k,values.includes(saved?.[k])?saved[k]:values[0]]));
}
export function completeExercise(a,g){
  const f=a.forces;
  if(!f||g.trial)return;
  const damaged={};
  for(const e of g.allies??[]){
    if(e.unitId==null||e.hp===e.maxHp||(!e.hp&&e.damagedAt==null))continue;
    const counts=damaged[e.unitId]??=Array(5).fill(0);
    counts[e.equipment]++;
  }
  for(const [id,counts] of Object.entries(damaged)){
    const prior=inRepair(f,id);
    (f.repairs??={})[id]={counts:counts.map((n,i)=>n+(prior[i]||0)),until:Date.now()+120000};
  }
  if(g.track?.length)f.exercise={level:g.level,track:g.track};
}
