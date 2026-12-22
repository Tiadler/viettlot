const pct = v => fmt(v*100,2)+'%'
const mean = list => list.reduce((s,v)=>s+v,0)/list.length
const ge3 = hist => hist.slice(3).reduce((s,v)=>s+v,0)

function aiView(){
  const b=a.benchmark, start=rows[a.ai.cut][1]
  return `<article class="bench">
    <div class="row"><div><h2>So sánh mô hình <span class="badge">V2</span></h2>
    <p>${fmt(a.ai.count)} kỳ kiểm tra · ${date(start)} – ${date(rows.at(-1)[1])}</p></div>
    <div class="controls">${b.runs[300]?'<label>Dữ liệu huấn luyện<select id="training"><option value="0">Mở rộng dần</option><option value="300">300 kỳ gần nhất</option></select></label>':''}
    <button id="exportAI">Tải kết quả CSV</button></div></div>
    <div id="comparison"></div>
    <details><summary>Cách đọc kết quả và quy trình kiểm tra</summary>
    <p>Mỗi mô hình chọn sáu số cho mỗi kỳ đã quay. Chỉ xét số chính. Trùng từ 3 số là một chỉ tiêu riêng, không đo tiền thưởng hoặc lợi nhuận. Brier đo sai số bình phương của xác suất từng số, càng thấp càng tốt.</p>
    <p>30% kỳ cuối dùng để kiểm tra. Các mô hình được huấn luyện lại sau mỗi ${b.step} kỳ, bắt đầu với ${a.ai.cut-100} kỳ đủ đặc trưng trong chế độ mở rộng. Cửa sổ 300 kỳ chỉ có ở phạm vi toàn lịch sử và giới hạn mẫu huấn luyện tại đầu mỗi đợt. Khoảng vắng, cặp và bộ ba vẫn tính từ đầu phạm vi đến trước kỳ dự báo. Logistic V1 giữ nguyên trọng số sau khi huấn luyện một lần.</p>
    <p>Logistic V2 và mô hình cây dùng tần suất, thời gian vắng và lịch sử cặp, bộ ba với các số của kỳ trước. LSTM đọc 12 kỳ trước. Bayes cập nhật xác suất từng số sau mỗi kỳ. Ensemble lấy trung bình đều sáu mô hình V2.</p>
    <p>Kiểm định một phía so với chọn đều sáu số, dùng phân bố chính xác của tổng số trùng và số kỳ trùng từ ba số. Holm hiệu chỉnh ${b.reference.tests} phép thử trên cả hai trò, mọi phạm vi, cửa sổ, mô hình và hai chỉ tiêu. Mốc 5% chỉ dùng cho giá trị đã hiệu chỉnh. Các khoảng Monte Carlo mô tả biến động khi chọn ngẫu nhiên.</p>
    <div id="folds"></div></details>
  </article>
  <article class="single bench"><div class="row"><h2>Phân bố số trùng</h2>
  <select aria-label="Đơn vị hiển thị" id="units"><option value="percent">Tỷ lệ</option><option value="count">Số kỳ</option></select></div>
  <div id="distribution"></div></article>
  <article class="single"><div class="row"><h2>Hiệu quả theo thời gian</h2><div class="controls">
  <select id="model" aria-label="Mô hình"></select>
  <select id="period" aria-label="Kỳ báo cáo"><option value="quarter">Theo quý</option><option value="month">Theo tháng</option><option value="year">Theo năm</option></select></div></div>
  <div id="trend"></div><p>Chỉ tính những kỳ thuộc tập kiểm tra. Kỳ báo cáo đầu và cuối có thể chưa đủ dữ liệu.</p></article>
  <article class="single"><div class="row"><h2 id="auditTitle"></h2><label>Lọc số trùng<select id="match"><option value="all">Tất cả</option><option value="win">Từ 3 số</option>${Array.from({length:7},(_,i)=>`<option value="${i}">${i} số</option>`).join('')}</select></label></div>
  <div id="data"></div>${pager()}</article>`
}

function showAI(){
  const b=a.benchmark, sim=b.simulation, count=a.ai.count, expected=a.ai.expected
  const rate=ge3(sim.hist)
  let models
  function refresh(){
    const mode=$('training')?.value || '0'
    const run=b.runs[mode]
    models={...run.models,'Logistic V1':b.reference}
    const selected=$('model').value||'Ensemble'
    $('model').innerHTML=Object.keys(models).map(name=>`<option>${name}</option>`).join('')
    $('model').value=selected
    const list=Object.entries(models).sort((x,y)=>y[1].actual-x[1].actual)
    const sig=list.filter(([,m])=>m.adj<.05 || m.adj3<.05)
    const conclusion=sig.length?'Có tín hiệu ở '+sig.map(v=>v[0]).join(', ')+'. Cần xác nhận trên các kỳ mới.':'Chưa có mô hình nào vượt chọn ngẫu nhiên ở mức 5% sau hiệu chỉnh.'
    const top=list.filter(([,m])=>m.actual===list[0][1].actual).map(([name])=>name)
    const delta=list[0][1].actual-expected
    $('comparison').innerHTML=call(`<b>${conclusion}</b> ${top.join(', ')} có số trùng trung bình cao nhất, ${fmt(list[0][1].actual,3)} số/kỳ (${delta>=0?'+':''}${fmt(delta,3)} so với kỳ vọng).`,sig.length>0)+
    table(['Mô hình','Trùng / kỳ','Tỷ lệ ≥ 3','Kỳ ≥ 3','p trùng / Holm','p ≥ 3 / Holm','Brier ↓'],[
      ['Ngẫu nhiên',fmt(expected,4),pct(rate),fmt(rate*count,2),'—','—',fmt(a.ai.brier0,6)],
      ...list.map(([name,m])=>[name,miniScore(m.actual,expected),pct(m.wins/count),m.wins,pval(m.p)+' / '+pval(m.adj),pval(m.p3)+' / '+pval(m.adj3),fmt(m.brier,6)])])+
      `<p>Mốc ngẫu nhiên dùng kỳ vọng lý thuyết. Với ${fmt(sim.trials)} chuỗi mô phỏng dài ${count} kỳ, 95% ở giữa có trung bình ${fmt(sim.band[0],3)}–${fmt(sim.band[1],3)} số trùng/kỳ và tỷ lệ trùng từ ba số ${pct(sim.rateBand[0])}–${pct(sim.rateBand[1])}.</p>`
    $('folds').innerHTML=table(['Đợt','Huấn luyện V2','Kiểm tra','Số kỳ kiểm tra'],run.blocks.map(([i,j,k],idx)=>[idx+1,date(rows[i][1])+' – '+date(rows[j-1][1]),date(rows[j][1])+' – '+date(rows[k-1][1]),k-j]))
    $('exportAI').onclick=()=>{
      const data=[['game','scope','window','model','id','date','pick1','pick2','pick3','pick4','pick5','pick6','hits','total_mean','p','holm','count_3plus','p_3plus','holm_3plus','brier']]
      for(const [name,m] of list) m.hits.forEach((v,i)=>{
        const [id,d]=rows[a.ai.cut+i]
        data.push([600+n,a.size,name==='Logistic V1'?'fixed':mode==='0'?'expanding':mode,name,id,d,...m.choices[i],v,m.actual,m.p,m.adj,m.wins,m.p3,m.adj3,m.brier])
      })
      downloadCSV(data,`benchmark-6${n}-${a.size}-${mode}.csv`)
    }
    histogram()
    detail()
  }
  function histogram(){
    const percent=$('units').value==='percent'
    const values=(hist,reference=false)=>hist.map(v=>percent?pct(reference?v:v/count):fmt(reference?v*count:v,reference?2:0))
    $('distribution').innerHTML=table(['Mô hình',...Array.from({length:7},(_,i)=>i+' số')],[
      ['Ngẫu nhiên',...values(sim.hist,true)],['Mô phỏng',...values(sim.observed,true)],
      ...Object.entries(models).map(([name,m])=>[name,...values(m.hist)])])+
      '<p>Ngẫu nhiên là phân bố siêu bội chính xác. Mô phỏng là trung bình của 10.000 chuỗi. Số kỳ ở hai dòng này có thể là số thập phân.</p>'
  }
  function detail(){
    const name=$('model').value,m=models[name],period=$('period').value
    const groups={}
    m.hits.forEach((v,i)=>{
      const [year,month]=rows[a.ai.cut+i][1].split('-')
      const label=period==='year'?year:period==='month'?month+'/'+year:'Q'+Math.ceil(month/3)+' / '+year
      if(!groups[label])groups[label]=[]
      groups[label].push(v)
    })
    $('trend').innerHTML=table(['Giai đoạn','Số kỳ','Trùng / kỳ','Ngẫu nhiên','Chênh lệch','Kỳ ≥ 3','Tỷ lệ ≥ 3'],
      Object.entries(groups).reverse().map(([label,g])=>{
        const wins=g.filter(v=>v>=3).length,diff=mean(g)-expected
        return [label,g.length,miniScore(mean(g),expected),fmt(expected,3),(diff>0?'+':'')+fmt(diff,3),wins,pct(wins/g.length)]
      }))
    $('auditTitle').textContent='Đối chiếu từng kỳ · '+name
    const filter=$('match').value
    const detailRows=[]
    m.hits.forEach((v,i)=>{
      if(filter!=='all' && !(filter==='win'?v>=3:v===Number(filter)))return
      const [id,d,all]=rows[a.ai.cut+i],actual=all.slice(0,6)
      const picks=[...m.choices[i]].sort((x,y)=>x-y)
      detailRows.push(['#'+String(id).padStart(5,'0'),date(d),picks.map(num=>ball(num,actual.includes(num)?'matched':'missed')).join(''),balls(actual),v,a.ai.baseline[i]])
    })
    page=0
    paged(detailRows.reverse(),part=>table(['Mã kỳ','Ngày','Mô hình','Kết quả','Trùng','Ngẫu nhiên¹'],part)+'<p>¹ Một lượt mô phỏng với seed 42. Các số trùng của mô hình được tô màu xanh đậm.</p>')
  }
  if($('training'))$('training').onchange=refresh
  $('units').onchange=histogram
  for(const id of ['model','period','match'])$(id).onchange=detail
  refresh()
}

function miniScore(v,ref){
  const width=Math.min(v/(ref*1.5)*100,100)
  return `<span class="mini score"><i style="display:block;width:${width}%"></i></span>${fmt(v,4)}`
}
