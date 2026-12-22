const games={45:'Mega 6/45',55:'Power 6/55'}
const weekdays=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy']
const gameOn=[45,0,55,45,55,45,55]
const dayMs=86400000
let followSchedule=true
function dailyClock(ms=Date.now()){
  // Vietnam uses UTC+7 year-round. Use UTC accessors on a shifted timestamp.
  const local=new Date(ms+7*3600000)
  const day=local.toISOString().slice(0,10)
  const start=Date.parse(day+'T00:00:00Z')
  const schedule=[]
  for(let i=local.getUTCHours()>=18?1:0;schedule.length<2;i++){
    const d=new Date(start+i*dayMs),game=gameOn[d.getUTCDay()]
    if(game && !schedule.some(item=>item.game===game)){
      schedule.push({game,day:d.toISOString().slice(0,10),weekday:weekdays[d.getUTCDay()],offset:i})
    }
  }
  return {schedule,day,todayGame:gameOn[local.getUTCDay()],closed:local.getUTCHours()>=18}
}
function drawInfo(game){
  const g=DATA[game]
  return g.reports[g.rows.length].nextDraw
}
function drawId(pick){
  return '#'+String(pick.id).padStart(5,'0')
}
function homeView(){
  const online=location.protocol!=='file:'
  const clock=dailyClock(), game=games[n], pick=drawInfo(n)
  const next=clock.schedule.find(d=>d.game===n)
  const ok=pick.date===next.day
  const theory=ge3(a.benchmark.simulation.hist)
  const reason=pick.model==='Ensemble'?'Ensemble lấy điểm trung bình từ sáu mô hình V2.':
    pick.model==='Logistic V1'?'Logistic V1 dùng tần suất trong 1, 5, 20, 50 và 100 kỳ trước cùng khoảng thời gian mỗi số vắng mặt.':
    pick.model==='Bayes'?'Bayes cập nhật xác suất từng số sau mỗi kỳ.':
    pick.model==='LSTM'?'LSTM đọc chuỗi xuất hiện của từng số trong 12 kỳ trước.':
    pick.model+' xét tần suất, khoảng vắng và lịch sử xuất hiện theo cặp, bộ ba.'
  const intro=!clock.todayGame?'Thứ hai không có lịch quay Mega hoặc Power.':clock.closed?'Đã qua 18h hôm nay.':'Lịch dự kiến theo giờ Việt Nam.'
  const ticket=ok?`
    <div class="row"><span class="kicker">${next.offset===0?'HÔM NAY':next.offset===1?'NGÀY MAI':'KỲ SẮP TỚI'} · ${drawId(pick)}</span><span class="clock">18h00 · GMT+7</span></div>
    <h2>${game}</h2><p>${next.weekday}, ${date(next.day)}</p>
    <div class="six" id="six">${pick.balls.map(v=>`<span>${pad(v)}</span>`).join('')}</div>
    <div class="row ticketFoot"><span>Sáu số chính · ${pick.model}</span>
    <button id="copyPick"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V3H3v13h2"/></svg> <span>Sao chép bộ số</span></button></div>`:
    `<div class="kicker">CẦN CẬP NHẬT</div><h2>${game}</h2><p>${next.weekday}, ${date(next.day)} · 18h00</p>
    <div class="notice">Dữ liệu dừng ở ${date(pick.last)}. ${online?'Đang chờ kết quả mới. <button id="refreshData">Tải lại trang</button>':'Mở <b>MoHomNay.cmd</b> trong thư mục dự án để tải các kỳ còn thiếu và tính bộ số cho kỳ sắp tới.'}</div>
    <p>Bộ số cũ được ẩn để tránh nhầm kỳ.</p>`
  return `<div class="wide dailyGrid">
    <article class="ticket">${ticket}</article>
    <article class="agenda"><h2>Lịch quay sắp tới</h2><p>${intro}</p>
    ${clock.schedule.map(d=>{const p=drawInfo(d.game);return `<button class="drawItem" data-draw="${d.game}" aria-pressed="${d.game===n}"><span class="daybox"><strong>${d.day.slice(-2)}</strong>Thg ${d.day.slice(5,7)}</span><span><b>${games[d.game]} ${d.day===p.date?drawId(p):''}</b><small>${d.weekday} · 18h00</small></span><span aria-hidden="true">›</span></button>`}).join('')}
    <p>Mega quay thứ tư, thứ sáu và chủ nhật. Power quay thứ ba, thứ năm và thứ bảy.</p>
    </article></div>
    <div class="two">
    <article class="rationale"><div class="row"><h2>${ok?'Vì sao chọn bộ này?':'Cách chọn bộ số'}</h2><button id="toBench">Xem kiểm tra AI ↗</button></div>
    ${ok?`<p>Trong tám mô hình dùng toàn bộ lịch sử với cùng tập kiểm tra, <b>${pick.model}</b> có tỷ lệ trùng từ ba số cao nhất.</p>
    <div class="record"><strong>${pct(pick.wins/pick.count)}</strong><span>${pick.wins} trên ${pick.count} kỳ kiểm tra<br>trùng ít nhất ba số chính</span></div>
    <p>${reason} Sáu số có điểm cao nhất theo thứ tự là <b>${pick.ranked.map(pad).join(' · ')}</b>. Bộ số trên được sắp xếp tăng dần.</p>
    <p>Mẫu kiểm tra kết thúc ngày ${date(pick.last)}. Tỷ lệ này mô tả mô hình trong quá khứ.</p>`:'<p>Mỗi trò chọn mô hình có tỷ lệ trùng ít nhất ba số cao nhất trên tập kiểm tra mở rộng, rồi lấy sáu số đứng đầu theo điểm của mô hình đó.</p>'}
    </article>
    <article><h2>Xác suất của một bộ số</h2>
    <div class="odds"><span>Trùng từ 3 số chính</span><b>${pct(theory)}</b></div>
    <div class="odds"><span>Trùng cả 6 số chính</span><b>1 / ${fmt(pick.combinations)}</b></div>
    ${call('Khi quay ngẫu nhiên và công bằng, mọi bộ sáu số đều có xác suất như nhau. Các kiểm định chưa cho thấy lợi thế dự báo ổn định.')}
    <p>${online?'Lịch kiểm tra dữ liệu mỗi ngày lúc 06h17 và 20h17, giờ Việt Nam.':'Để cập nhật mỗi ngày, mở <b>MoHomNay.cmd</b>.'} Lịch có thể thay đổi vào dịp lễ. <a href="https://vietlott.vn/vi/trung-thuong/ket-qua-trung-thuong/6${n}">Kiểm tra lịch Vietlott</a>.</p>
    </article></div>`
}

function bindHome(){
  if($('refreshData'))$('refreshData').onclick=()=>location.reload()
  document.querySelectorAll('[data-draw]').forEach(b=>b.onclick=()=>{
    n=+b.dataset.draw
    followSchedule=n===dailyClock().schedule[0].game
    render()
  })
  $('toBench').onclick=()=>{tab=6;$('scope').value='0';render()}
  const button=$('copyPick')
  if(button)button.onclick=async()=>{
    const value=drawInfo(n).balls.map(pad).join(' ')
    const label=button.querySelector('span')
    try{
      await navigator.clipboard.writeText(value)
      label.textContent='Đã sao chép'
    }catch{
      const field=document.createElement('input')
      field.readOnly=true
      field.value=value
      field.setAttribute('aria-label','Sao chép thủ công')
      button.replaceWith(field)
      field.select()
    }
  }
}
