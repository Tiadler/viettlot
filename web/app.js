const $ = id => document.getElementById(id)
const fmt = (v,d=0) => v.toLocaleString('vi-VN',{minimumFractionDigits:d,maximumFractionDigits:d})
const pval = v => v<0.0001 ? '&lt; 0,0001' : fmt(v,4)
const date = d => d.split('-').reverse().join('/')
const pad = n => String(n).padStart(2,'0')
const ball = (n,css='') => `<span class="ball ${css}">${pad(n)}</span>`
const balls = arr => arr.map(b=>ball(b)).join('')
const card = (title,value,note) => `<div class="card"><small>${title}</small><strong>${value}</strong><small>${note}</small></div>`
const call = (s,warn=false) => `<div class="call ${warn?'warn':''}">${s}</div>`
const table = (heads,body) => `<div class="scroll"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
const mini = (v,top) => `<span class="mini"><i style="display:block;width:${100*v/top}%"></i></span>${v}`
let n=dailyClock().schedule[0].game, tab=-1, a, rows, page=0
const tabs=['Tổng quan','Tần suất','Cặp số','Phân bố','Độc lập','Giai đoạn','AI · V2','Lịch sử']

function plot(items,ref,label,width=740,base=0){
  const x=43, y=17, h=216, step=(width-x-10)/items.length
  const top=Math.max(...items.flatMap(d=>[d[1],d[2]]))
  const unit=Math.max(1,Math.ceil((top-base)/4))
  const py=v=>y+h-(v-base)*h/(unit*4)
  let grid='',bars='',points=[]
  for(let i=0;i<=4;i++){
    const t=base+i*unit, b=py(t)
    grid+=`<line x1="${x}" x2="${width-10}" y1="${b}" y2="${b}" stroke="#e3e9ee"/><text x="${x-10}" y="${b+4}" text-anchor="end">${t}</text>`
  }
  items.forEach(([name,v,expect],i)=>{
    const mid=x+step*(i+.5), barWidth=Math.min(step*.72,40)
    bars+=`<rect x="${mid-barWidth/2}" y="${py(v)}" width="${barWidth}" height="${Math.max(0,py(base)-py(v))}" rx="2" fill="${v>=expect?'#028878':'#92cfc6'}"><title>${name} · ${v} kỳ · Kỳ vọng ${fmt(expect,2)}</title></rect>`
  if(i%Math.ceil(items.length/17)===0){
      bars+=`<text text-anchor="middle" x="${mid}" y="${h+y+23}">${name.split('–')[0]}</text>`
    }
    points.push(`${mid},${py(expect)}`)
  })
  return `<div class="legend"><span><i class="dot"></i> Số kỳ ghi nhận</span><span><i class="dash"></i> ${ref}</span></div><div class="scroll"><svg class="chart" role="img" aria-label="${label}" viewBox="0 0 ${width} 268">${grid}${bars}<polyline fill="none" stroke="#c16a19" stroke-width="2" stroke-dasharray="5 4" points="${points.join(' ')}"/></svg></div>`
}
function freqChart(){
  const mean=a.size*6/n
  return plot(a.freq.map(v=>[pad(v[0]),v[1],mean]),'Kỳ vọng '+fmt(mean,1)+' lần / số','Số lần xuất hiện của từng số')
}
function pairTable(data){
  return table(['Cặp số','Số kỳ','p sau Holm'],data.map(v=>[ball(v[0])+ball(v[1]),mini(v[2],a.pairs[0][2]),pval(v[3])]))
}
function overview(){
  const sorted=[...a.freq].sort((x,y)=>y[1]-x[1]), top=sorted[0], ai=a.ai
  const hot=sorted.filter(v=>v[1]===top[1]).map(v=>pad(v[0])).join(', ')
  const unusual=a.freq.filter(v=>v[3]<.05)
  const lag=Math.min(...a.lags.map(d=>d.adj))
  const bestP=Math.min(...Object.values(a.benchmark.runs).flatMap(run=>Object.values(run.models).flatMap(model=>[model.adj,model.adj3])))
  return `<div class="cards">
    ${card('Kỳ đã phân tích',fmt(a.size),fmt(a.size*6)+' lượt số chính')}
    ${card('Số xuất hiện nhiều nhất',hot,top[1]+' kỳ · '+fmt(top[1]*100/a.size,2)+'%')}
    ${card('Tổng trung bình',fmt(a.sums.mean,2),'Kỳ vọng '+(3*(n+1))+' điểm')}
    ${card('Ensemble · Trùng / kỳ',fmt(a.benchmark.runs[0].models.Ensemble.actual,3),'Ngẫu nhiên '+fmt(ai.expected,3))}
  </div><div class="wide"><article>
    <div class="row"><h2>Tần suất từng số</h2><span class="badge">${n} số</span></div>
    <p>Mỗi cột là số kỳ có mặt của một số chính.</p>${freqChart()}
    ${call(`<b>Kiểm định đồng đều · p = ${pval(a.uniform)}</b><br>${a.uniform<.05?'Có dấu hiệu lệch khỏi phân bố đều.':'Chưa thấy bằng chứng lệch khỏi phân bố đều.'} ${unusual.length?'Có '+unusual.length+' số đáng chú ý.':'Không có số riêng lẻ nào bất thường sau hiệu chỉnh Holm.'}`,a.uniform<.05||unusual.length>0)}
    </article><article><h2>Cặp xuất hiện nhiều nhất</h2><p>Trong ${fmt(a.pairs.length)} cặp có thể có</p>${pairTable(a.pairs.slice(0,5))}
    <p>Trung bình lý thuyết · ${fmt(a.size*30/n/(n-1),2)} lần / cặp.</p>
    </article></div>
    <article><h2>Kết quả kiểm định</h2>
    ${table(['Câu hỏi','Giá trị p','Kết luận ở mức 5%'],[
      ['Có cặp xuất hiện quá nhiều?',pval(a.pairs[0][3]),a.pairs[0][3]<.05?'Có dấu hiệu':'Chưa có bằng chứng'],
      ['Số trùng giữa các kỳ có bất thường?',pval(lag),lag<.05?'Có dấu hiệu':'Chưa có bằng chứng'],
      ['Hai nửa lịch sử khác nhau?',pval(a.periods.p),a.periods.p<.05?'Có dấu hiệu':'Chưa có bằng chứng'],
      ['AI V2 vượt chọn ngẫu nhiên?',pval(bestP),bestP<.05?'Có dấu hiệu':'Chưa có bằng chứng']])}
    <p>Với cặp số và độ trễ, bảng dùng giá trị p nhỏ nhất sau hiệu chỉnh trong nhóm. Xem cách kiểm định tại từng mục.</p></article>`
}
function frequencies(){
  return `<article><h2>Tần suất và độ lệch</h2><p>Kiểm định χ² có hiệu chỉnh cho lấy mẫu không hoàn lại · p = ${pval(a.uniform)}. Mỗi số có xác suất ${fmt(600/n,2)}% xuất hiện trong một kỳ.</p>${freqChart()}
  <div class="row"><h2>Chi tiết ${n} số</h2><select aria-label="Thứ tự số" id="order"><option value="more">Nhiều nhất</option><option value="less">Ít nhất</option><option value="num">Theo số</option></select></div>
  <p>Kiểm định nhị thức hai phía cho từng số. Cột cuối đã hiệu chỉnh Holm cho ${n} phép thử.</p>
  <div id="freqTable"></div></article>`
}
function showFreq(){
  const cmp={more:(x,y)=>y[1]-x[1],less:(x,y)=>x[1]-y[1],num:(x,y)=>x[0]-y[0]}
  const max=Math.max(...a.freq.map(x=>x[1]))
  $('freqTable').innerHTML=table(['Số','Số kỳ','Tỷ lệ','Lệch so với kỳ vọng','p gốc','p sau Holm'],
  [...a.freq].sort(cmp[$('order').value]).map(([num,c,p,adj])=>[ball(num),mini(c,max),fmt(100*c/a.size,2)+'%',fmt(c-6*a.size/n,1),pval(p),pval(adj)]))
}
function pager(){
  return `<div class="row" id="pages"><small id="count"></small><div class="controls"><button id="prev">← Trước</button><button id="next">Sau →</button></div></div>`
}
function paged(data,renderer){
  const len=20, start=page*len
  $('data').innerHTML=data.length?renderer(data.slice(start,start+len)):call('Không có kết quả phù hợp.')
  $('count').textContent=data.length?`${start+1}–${Math.min(start+len,data.length)} / ${fmt(data.length)}`:'0 kết quả'
  $('prev').disabled=page===0
  $('next').disabled=start+len>=data.length
  for(const [key,step] of [['prev',-1],['next',1]]) $(key).onclick=()=>{page+=step;paged(data,renderer)}
}
function pairs(){
  return `<article><div class="row"><h2>Cặp số cùng xuất hiện</h2>
  <label>Lọc theo số<select id="needle"><option value="0">Tất cả</option>${a.freq.map(v=>`<option value="${v[0]}">${pad(v[0])}</option>`).join('')}</select></label></div>
  <p>${fmt(a.pairs.length)} cặp · Kỳ vọng ${fmt(a.size*30/n/(n-1),2)} lần / cặp. Kiểm định nhị thức một phía tìm tần suất cao, hiệu chỉnh Holm trên tất cả cặp.</p>
  ${call(a.pairs[0][3]<.05?'Có cặp vượt ngưỡng thống kê 5%.':'Chưa thấy cặp xuất hiện nhiều bất thường sau hiệu chỉnh. Số lần cao nhất chỉ là thứ hạng quan sát.',a.pairs[0][3]<.05)}
  <div id="data"></div>${pager()}</article>`
}
function showPairs(){
  const k=+$('needle').value
  page=0
  paged(a.pairs.filter(v=>!k||v[0]===k||v[1]===k),pairTable)
}
function distribution(){
  const s=a.sums, m=Math.floor(n/2)
  function breakdown(item,left,right){
    const pct=item.total/(6*a.size)*100
    return `<div class="breakdown"><div class="row"><b>${left} · ${fmt(pct,2)}%</b><b>${right} · ${fmt(100-pct,2)}%</b></div>
    <div class="bar"><i style="width:${pct}%"></i></div><small>${fmt(item.total)} lượt &nbsp; / &nbsp; ${fmt(a.size*6-item.total)} lượt</small></div>`
  }
  return `<div class="wide"><article><h2>Phân bố tổng sáu số</h2>
   <p>Trung bình ${fmt(s.mean,2)} · Trung vị ${fmt(s.median,1)} · Độ lệch chuẩn ${fmt(s.sd,2)} · Khoảng ${s.low}–${s.high}</p>
   ${plot(s.bins.map(([lo,hi,v,e])=>[lo+'–'+hi,v,e]),'Kỳ vọng theo tổ hợp','Phân bố tổng')}
   <p>Trục ngang ghi đầu khoảng, mỗi khoảng rộng 10 điểm, cắt tại giới hạn có thể. Rê chuột lên cột để xem khoảng chính xác.</p>
   </article><article><h2>Chẵn / lẻ và nhỏ / lớn</h2><p>Tỷ lệ trên ${fmt(6*a.size)} lượt số chính.</p>
   ${breakdown(a.even,'Chẵn','Lẻ')}${breakdown(a.small,'Nhỏ','Lớn')}
   ${call(`Nhỏ từ 01 đến ${m}, lớn từ ${m+1} đến ${n}. Vì có ${n} số nên tỷ lệ lý thuyết của nhóm chẵn và nhóm nhỏ cùng là ${fmt(m*100/n,2)}%.`)}</article></div>
   <div class="two">${[[a.even,'chẵn','lẻ'],[a.small,'nhỏ','lớn']].map(([obj,left,right])=>`<article><h2>Số ${left} và số ${right} trong một kỳ</h2>${table([left+' / '+right,'Số kỳ','Tỷ lệ','Kỳ vọng (kỳ)'],obj.hist.map((v,i)=>[i+' / '+(6-i),v,fmt(v*100/a.size,2)+'%',fmt(obj.expected[i],1)]))}</article>`).join('')}</div>`
}
function lagView(){
  const best=Math.min(...a.lags.map(d=>d.adj))
  return `<article><h2>Các kỳ có lặp lại số nhiều hơn dự kiến?</h2><p>Độ trễ 1 so hai kỳ liền nhau. Độ trễ 3 so mỗi kỳ với kỳ trước đó ba lượt. Kỳ vọng ${fmt(36/n,4)} số trùng cho mỗi lần so sánh.</p>
  ${call(best<.05?'Có độ trễ cho thấy mức trùng khác kỳ vọng.':'Chưa thấy mức trùng bất thường ở độ trễ 1–10 sau hiệu chỉnh Holm. Kiểm tra này không loại trừ mọi dạng phụ thuộc.',best<.05)}
  ${table(['Độ trễ','Lượt so','Trùng trung bình','p hai phía','p sau Holm'],a.lags.map(d=>[d.lag+' kỳ',fmt(a.size-d.lag),fmt(d.mean,4),pval(d.p),pval(d.adj)]))}
  <p>Dưới giả thuyết độc lập và đều, số trùng có phân bố siêu bội. Kiểm định dùng phân bố chính xác của tổng số trùng cho từng độ trễ.</p></article>`
}
function periods(){
  const p=a.periods, c=p.cut, last=a.size-c
  const data=p.first.map((v,i)=>[i+1,v,p.last[i],100*(p.last[i]/last-v/c)]).sort((x,y)=>Math.abs(y[3])-Math.abs(x[3]))
  return `<article><h2>So sánh hai giai đoạn bằng nhau theo số kỳ</h2>
  <p>Giai đoạn 1 · ${date(rows[0][1])} – ${date(rows[c-1][1])} (${c} kỳ)<br>Giai đoạn 2 · ${date(rows[c][1])} – ${date(rows.at(-1)[1])} (${last} kỳ)</p>
  ${call(`<b>p = ${pval(p.p)}</b> · ${p.p<.05?'Có dấu hiệu thay đổi phân bố.':'Chưa thấy khác biệt có ý nghĩa thống kê giữa hai giai đoạn.'} So sánh tổng bình phương chênh lệch tỷ lệ của ${n} số với ${fmt(p.trials)} lần hoán vị nguyên kỳ.` ,p.p<.05)}
  <p>Xếp theo mức thay đổi tuyệt đối. Đây là kiểm định chung cho toàn bộ dãy số.</p>
  ${table(['Số','Giai đoạn 1','Giai đoạn 2','Chênh lệch (điểm %)'],data.map(([b,x,y,d])=>[ball(b),fmt(x*100/c,2)+'%',fmt(y*100/last,2)+'%',(d>0?'+':'')+fmt(d,2)]))}</article>`
}

function historyView(){
  return `<article><div class="row"><h2>Lịch sử quay số</h2><input id="search" aria-label="Tra cứu lịch sử" placeholder="Mã kỳ hoặc ngày dd/mm/yyyy"></div>
  <p>A · GitHub &nbsp; B · Kết Quả Điện Toán &nbsp; AB · Hai nguồn khớp${n===55?' &nbsp; Số màu cam là số đặc biệt, được loại khỏi tất cả phân tích.':''}</p><div id="data"></div>${pager()}</article>`
}
function showHistory(){
  page=0
  const q=$('search').value.trim().replace('#','')
  const data=rows.filter(([id,day])=>String(id).padStart(5,'0').includes(q)||date(day).includes(q)).reverse()
  paged(data,subset=>table(['Mã kỳ','Ngày quay','Bộ số','Nguồn'],subset.map(([i,d,b,s])=>['#'+String(i).padStart(5,'0'),date(d),balls(b.slice(0,6))+(n===55?ball(b[6],'bonus'):''),s])))
}
function render(){
  page=0
  const home=tab===-1
  document.body.classList.toggle('home',home)
  const set=DATA[n]
  rows=home?set.rows:set.rows.slice(-Number($('scope').value))
  a=set.reports[rows.length]
  $('title').textContent='Phân tích '+(n===45?'Mega 6/45':'Power 6/55')
  $('dates').textContent=fmt(rows.length)+' kỳ quay   ·   '+date(rows[0][1])+' – '+date(rows.at(-1)[1])
  if(home){
    $('title').textContent='Bộ số cho kỳ sắp tới'
    $('dates').textContent='Hôm nay, '+date(dailyClock().day)+' · Giờ Việt Nam'
  }
  document.querySelectorAll('[data-game]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.game===n))
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tab===tab))
  $('content').innerHTML=home?homeView():[overview,frequencies,pairs,distribution,lagView,periods,aiView,historyView][tab]()
  if(home)bindHome()
  const count=s=>fmt(rows.filter(r=>r[3]===s).length)
  $('sources').innerHTML=`<p>Trong phạm vi này, ${count('AB')} kỳ khớp cả hai nguồn, ${count('A')} kỳ chỉ có A và ${count('B')} kỳ chỉ có B. ${n===45?'Các kỳ đầu trước #00198 được đánh số theo ngày từ kỳ đầu tiên.':'Bản ghi Power #00944 ngày 23/09/2022 trong nguồn A bị lẫn dữ liệu Mega. Đã dùng kết quả Power ngày 14/10/2023 của nguồn B.'}</p>`
  if(tab===1){$('order').onchange=showFreq;showFreq()}
  if(tab===2){$('needle').onchange=showPairs;showPairs()}
  if(tab===6)showAI()
  if(tab===7){$('search').oninput=showHistory;showHistory()}
}
$('csv').onclick=()=>{
  const data=[['id','date','n1','n2','n3','n4','n5','n6','bonus','source'],...rows.map(([i,d,b,s])=>[i,d,...b.slice(0,6),b[6]||'',s])]
  downloadCSV(data,`vietlott-6${n}-${rows.length}.csv`)
}
function downloadCSV(data,name){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([data.map(v=>v.join(',')).join('\r\n')],{type:'text/csv'}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('tabs').innerHTML='<button data-tab="-1">Trang chính</button>'+tabs.map((v,i)=>`<button data-tab="${i}">${v}</button>`).join('')
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
  tab=+b.dataset.tab
  if(tab===-1){followSchedule=true;n=dailyClock().schedule[0].game}
  render()
})
document.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>{
  n=+b.dataset.game
  if(tab===-1)followSchedule=n===dailyClock().schedule[0].game
  render()
})
$('scope').onchange=render
let lastClock=JSON.stringify(dailyClock())
function checkDay(){
  const clock=dailyClock()
  if(lastClock===JSON.stringify(clock))return
  lastClock=JSON.stringify(clock)
  if(tab===-1){
    if(followSchedule)n=clock.schedule[0].game
    render()
  }
}
setInterval(checkDay,15000)
document.addEventListener('visibilitychange',checkDay)
// Check only a small manifest on the hosted home page. Leave open reports alone.
async function refreshPublishedDraws(){
  if(tab!==-1 || document.hidden || !/^https?:$/.test(location.protocol))return
  try{
    const response=await fetch('/version.json',{cache:'no-store'})
    if(!response.ok)return
    const published=await response.json()
    if(tab===-1 && [45,55].some(g=>Number.isInteger(published[g]) && published[g]>DATA[g].rows.length)){
      location.reload()
    }
  }catch{ /* Keep the current snapshot when temporarily offline. */ }
}
setInterval(refreshPublishedDraws,300000)
document.addEventListener('visibilitychange',refreshPublishedDraws)
render()
