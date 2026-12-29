const get = id => document.getElementById(id)
const video = document.querySelector('video')
const strikes = [...get('strikes').children]
const names = 'Шустрик Дымок Бублик Гром Скала Искра Башня Рубин Лучик Вихрь Стрела Эхо Шторм Волна Блик Клык'.split(' ')
const colors = ['#52efff','#ffca25']
const keys = new Set()
function loadImage(path) {
  const img = new Image()
  img.src = path
  return img
}
const beach = loadImage('beach.png')
const team = loadImage('team.png')
const island = loadImage('island.png')
const actors = loadImage('actors.png')
const boxes = [
  [80,26,542,331], [670,6,829,352], [64,365,612,265],
  [808,365,613,265], [262,644,243,374]
]
let screen = 'home'
let elapsed = 0
let selected = []
let fighters, lives, round, players, allies, patrols
let ready = [false,false]

function show(id) {
  screen = id
  keys.clear()
  elapsed = 0
  ready = [false,false]
  video.pause()
  for (const section of document.querySelectorAll('section')) section.hidden = section.id !== id
  get('back').hidden = id === 'home'
  get('pause').hidden = !['chase','expedition'].includes(id)
  window.scrollTo(0,0)
}

function result(title, detail, action, callback) {
  show('result')
  get('message').textContent = title
  get('detail').textContent = detail
  get('next').textContent = action
  get('next').onclick = callback
}

function pause() {
  keys.clear()
  if (!get('pause').hidden && !get('breakTime').open) get('breakTime').showModal()
}
get('resume').onclick = () => get('breakTime').close()
get('pause').onclick = pause
window.addEventListener('blur',pause)
get('back').onclick = () => show('home')
get('teamButton').onclick = () => show('gallery')
get('start').onclick = () => {
  show('movie')
  video.currentTime = 0
  video.play().catch(() => {
    if (screen === 'movie') video.controls = true
  })
}
video.onended = get('skip').onclick = startChase
get('quick').onclick = chooseTeam
get('undo').onclick = chooseTeam

function sprite(ctx,index,x,y,width,reverse=false,angle=0) {
  const box = boxes[index]
  const height = width * box[3]/box[2]
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(reverse ? -1 : 1,1)
  ctx.drawImage(actors,...box,-width/2,-height,width,height)
  ctx.restore()
}

function menuFrame() {
  const ctx = get('brothers').getContext('2d')
  ctx.clearRect(0,0,1280,720)
  for (let i=0;i<2;i++) {
    const x = 340+i*600
    ctx.fillStyle = '#562a1359'
    ctx.beginPath()
    ctx.ellipse(x,676,172,13,0,0,Math.PI*2)
    ctx.fill()
    sprite(ctx,2+i,x,680,550,i===1,Math.sin(elapsed*3+i)*.023)
  }
}

function startChase() {
  show('chase')
  lives = 3
  round = 1
  resetWave()
}

function resetWave() {
  elapsed = 0
  fighters = [0,1].map(i=>({hit:null,arrival:1.75+i*.38}))
}

function inRange(fighter) {
  return fighter.hit === null && elapsed >= fighter.arrival && elapsed < fighter.arrival+1.9-round*.18
}

function strike(i) {
  if (screen !== 'chase' || get('breakTime').open) return
  if (!ready.every(Boolean)) {
    ready[i] = true
    return
  }
  if (inRange(fighters[i])) fighters[i].hit = elapsed
}

strikes.forEach((button,i) => {
  button.onpointerdown = event => {
    event.preventDefault()
    strike(i)
  }
  button.onclick = event => {
    if (event.detail === 0) strike(i)
  }
})

function chaseFrame() {
  const ctx = get('action').getContext('2d')
  const active = ready.every(Boolean)
  const offset = (elapsed*170)%2560
  for (let i=0;i<3;i++) {
    ctx.save()
    ctx.translate(1280*(i+i%2)-offset,0)
    if (i%2) ctx.scale(-1,1)
    ctx.drawImage(beach,0,0,1280,720)
    ctx.restore()
  }
  const floor = 585+Math.sin(elapsed*20)*3
  sprite(ctx,0,158+25*Math.sin(elapsed*3),floor,390)
  sprite(ctx,1,804,floor,915)
  get('score').textContent = active
    ? 'Волна '+round+'/3   ·   '+ '♥'.repeat(lives)+'   ·   Удар по жёлтому сигналу!'
    : 'Нажмите обе кнопки готовности'
  fighters.forEach((fighter,i) => {
    const x = 400+i*245
    const jump = Math.min(1,elapsed/fighter.arrival)
    const flight = fighter.hit === null ? 0 : elapsed-fighter.hit
    const canHit = active && inRange(fighter)
    const key = i===0 ? 'A' : 'L'
    const hint = canHit ? 'Удар!' : fighter.hit !== null ? 'Попал!' : 'Жди'
    strikes[i].textContent = names[i]+' · '+key+' · '+(active ? hint : ready[i] ? 'Готов' : 'Готов?')
    strikes[i].classList.toggle('ready',canHit)
    if (active) {
      sprite(ctx,4,125+x*jump-100-1000*flight,400+100*(1-jump)-190*Math.sin(Math.PI*jump)-230*flight+590*flight**2,115,false,-7*flight)
    }
    const lunge = Math.max(0,Math.sin(Math.min(1,flight*3)*Math.PI))
    sprite(ctx,2+i,x+105-lunge*70,floor-186-lunge*55,198,true)
  })
  if (!active) return
  if (fighters.every(f=>f.hit!==null && elapsed-f.hit>.8)) {
    if (round === 3) result('Оторвались!','Выберите двух героев для поисков на острове.','К команде',chooseTeam)
    else {
      round++
      resetWave()
    }
  } else if (fighters.some(f=>f.hit===null && elapsed>=f.arrival+1.9-round*.18)) {
    lives--
    if (lives) resetWave()
    else result('Охотники догнали вас','Каждый отвечает за своего раптора. Нажмите, когда кнопка станет жёлтой.','Ещё раз',startChase)
  }
}

function chooseTeam() {
  show('selection')
  selected = []
  get('cast').replaceChildren()
  get('prompt').textContent = 'Игрок 1, выбери героя'
  names.forEach((name,index) => {
    const card = document.createElement('button')
    card.setAttribute('aria-label',name)
    const caption = document.createElement('span')
    caption.textContent = name
    card.append(caption)
    card.style.backgroundPosition = (index%4*100/3)+'% '+[9,37,65,93][Math.floor(index/4)]+'%'
    card.onclick = () => {
      selected.push(index)
      card.disabled = true
      get('prompt').textContent = 'Игрок 2, выбери героя'
      if (selected.length === 2) startExpedition()
    }
    get('cast').append(card)
  })
}

const controls = [
  ['KeyA','KeyD','KeyW','KeyS'],
  ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
]
const maps = controls.map((_,i) => {
  const panel = document.createElement('div')
  panel.style.setProperty('--player',colors[i])
  const title = document.createElement('div')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 720
  canvas.onpointerdown = event => {
    const bounds = canvas.getBoundingClientRect()
    players[i].goal = {x:(event.clientX-bounds.left)/bounds.width,y:(event.clientY-bounds.top)/bounds.height}
    ready[i] = true
  }
  panel.append(title,canvas)
  get('maps').append(panel)
  return {title,ctx:canvas.getContext('2d')}
})

function startExpedition() {
  show('expedition')
  lives = 5
  players = selected.map((index,i)=>({index,x:.42+i*.16,y:.48,score:0,immune:0}))
  const remaining = names.map((_,i)=>i).filter(i=>!selected.includes(i))
  const first = remaining.includes(2) ? 2 : remaining[0]
  const others = remaining.filter(i=>i!==first)
  const ids = [first]
  while (ids.length<4) ids.push(others.splice(Math.floor(Math.random()*others.length),1)[0])
  allies = [[.2,.23],[.76,.22],[.2,.75],[.79,.59]].map(([x,y],i)=>({x,y,index:ids[i]}))
  patrols = [{x:.3,y:.35},{x:.6,y:.64}]
}

window.addEventListener('keydown',event => {
  if (get('breakTime').open) return
  if (screen === 'chase' && ['KeyA','KeyL'].includes(event.code)) {
    if (!event.repeat) strike(event.code==='KeyA'?0:1)
  }
  if (screen !== 'expedition') return
  controls.forEach((group,i)=>{
    if (!group.includes(event.code)) return
    event.preventDefault()
    ready[i] = true
    players[i].goal = null
    keys.add(event.code)
  })
})
window.addEventListener('keyup',event=>keys.delete(event.code))
const port = {x:.74,y:.8}
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
function move(player,i,dt) {
  const [left,right,up,down] = controls[i].map(code=>Number(keys.has(code)))
  const dx = player.goal ? player.goal.x-player.x : right-left
  const dy = player.goal ? player.goal.y-player.y : down-up
  const scale = Math.min(1,dt*.24/(Math.hypot(dx,dy)||1))
  player.x = Math.min(.93,Math.max(.07,player.x+dx*scale))
  player.y = Math.min(.91,Math.max(.09,player.y+dy*scale))
  if (elapsed>player.immune && patrols.some(car=>distance(player,car)<.063)) {
    lives--
    player.immune = elapsed+2
    player.x = .42+i*.16
    player.y = .48
    player.goal = null
    return
  }
  // Оставляем хотя бы одного союзника напарнику.
  const found = allies.findIndex(friend=>distance(friend,player)<.081)
  if (found>=0 && player.score<3) {
    player.score++
    allies.splice(found,1)
  }
}

function portrait(ctx,character,color,radius) {
  const i = character.index
  ctx.save()
  ctx.translate(character.x*720,character.y*720)
  ctx.beginPath()
  ctx.arc(0,0,radius,0,Math.PI*2)
  ctx.strokeStyle = '#092331'
  ctx.lineWidth = 14
  ctx.stroke()
  ctx.lineWidth = 9
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.clip()
  ctx.drawImage(team,314*(i%4)+54,100+276*Math.floor(i/4),205,205,-radius,-radius,2*radius,2*radius)
  ctx.restore()
}

function mapFrame(dt) {
  const active = ready.every(Boolean)
  if (active) {
    patrols[0].x = .5+.35*Math.sin(elapsed*1.05)
    patrols[1].x = .5+.37*Math.cos(elapsed*1.2)
    players.forEach((p,i)=>move(p,i,dt))
  }
  get('mission').textContent = !active ? 'Коснитесь обеих карт'
    : (allies.length ? 'Найдите союзников · '+(4-allies.length)+'/4' : 'Вместе в порт!')+'  '+ '♥'.repeat(Math.max(0,lives))
  maps.forEach(({title,ctx},i)=>{
    const player = players[i]
    const count = player.score===3 && allies.length ? 'Ход напарника' : player.score
    title.textContent = names[player.index]+(i?' · ← ↑ ↓ →':' · WASD')+' · '+count+(ready[i]&&!active?' ✓':'')
    ctx.drawImage(island,0,0,720,720)
    ctx.fillStyle = allies.length ? '#05223a' : '#007a4c'
    ctx.fillRect(473,550,120,54)
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.font = 'bold 34px sans-serif'
    ctx.fillText('Порт',533,589)
    for (const friend of allies) portrait(ctx,friend,'#7eff63',35+3*Math.sin(5*elapsed))
    for (const car of patrols) sprite(ctx,0,car.x*720,car.y*720+24,90)
    for (const j of [1-i,i]) {
      const p = players[j]
      ctx.globalAlpha = elapsed<p.immune ? .55 : 1
      portrait(ctx,p,colors[j],i===j?38:29)
      ctx.globalAlpha = 1
    }
  })
  if (lives<=0) result('Нас заметили!','Обходите джипы, пока они патрулируют дорогу.','Повторить поиск',startExpedition)
  else if (!allies.length && players.every(p=>distance(p,port)<.105)) {
    result('Команда спасена!',names[selected[0]]+' и '+names[selected[1]]+' привели четырёх друзей в порт.','Новая команда',chooseTeam)
  }
}

let previous = performance.now()
function frame(now) {
  const dt = Math.min(.05,(now-previous)/1000)
  previous = now
  if (!get('breakTime').open) {
    if (screen==='home' || ready.every(Boolean)) elapsed+=dt
    if (screen==='home') menuFrame()
    if (screen==='chase') chaseFrame()
    if (screen==='expedition') mapFrame(dt)
  }
  requestAnimationFrame(frame)
}
Promise.all([actors,team,beach,island].map(img=>img.decode())).then(()=>requestAnimationFrame(frame))
