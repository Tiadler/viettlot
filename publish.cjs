const fs = require('node:fs')
const html = fs.readFileSync('index.html','utf8')
const payload = html.match(/<script>const DATA=(.*);<\/script>/)
if(!payload)throw Error('Missing dashboard payload')
const data=JSON.parse(payload[1])
for(const game of [45,55]){
  const {rows,reports}=data[game]
  const pick=reports[rows.length].nextDraw
  if(pick.last!==rows.at(-1)[1] || pick.id!==rows.at(-1)[0]+1 ||
    pick.date<=pick.last || pick.balls.length!==6 ||
    new Set(pick.balls).size!==6 ||
    !pick.balls.every(b=>Number.isInteger(b)&&b>=1&&b<=game))
      throw Error('Invalid daily selection for '+game)
  console.log('6/'+game+' #'+pick.id+' '+pick.date)
}
fs.mkdirSync('dist',{recursive:true})
fs.copyFileSync('index.html','dist/index.html')
fs.copyFileSync('data/LICENSE-vietlott-data.txt','dist/LICENSE-vietlott-data.txt')
fs.writeFileSync('dist/version.json', JSON.stringify({
  45: data[45].rows.length,
  55: data[55].rows.length
}))
