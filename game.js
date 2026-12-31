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
const raptors = loadImage('raptors.png')
const boxes = [
  [80,26,542,331], [670,6,829,352], [0,0,1254,600],
  [0,635,1254,619], [262,644,243,374]
]
let screen = 'home'
let elapsed = 0
let selected = []
let fighters, lives, round, players, allies, patrols
let playerCount = 2
let ready = []
let levelIndex = 0

function show(id) {
  screen = id
  keys.clear()
  elapsed = 0
  ready = Array(playerCount).fill(false)
  video.pause()
  for (const section of document.querySelectorAll('section')) section.hidden = section.id !== id
  get('back').hidden = id === 'home'
  get('pause').hidden = !['chase','expedition','wild','cartoon','trail','station'].includes(id)
  if (id!=='wild') releasePads()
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
setupAdventure()
get('solo').onclick = () => startGame(1)
get('start').onclick = () => startGame(2)
function startGame(count) {
  playerCount = count
  const choice = get('location').value
  if (choice!=='chase') return enterWorld(Number(choice))
  if (count===1) return startChase()
  show('movie')
  video.currentTime = 0
  video.play().catch(() => {
    if (screen === 'movie') video.controls = true
  })
}
video.onended = get('skip').onclick = startChase
const quickMode = get('quickMode')
get('quick').onclick = () => {
  quickMode.returnValue = ''
  quickMode.showModal()
}
quickMode.onclose = () => {
  if (!quickMode.returnValue) return
  playerCount = Number(quickMode.returnValue)
  chooseTeam(Number(get('levelChoice').value))
}
get('undo').onclick = () => chooseTeam(levelIndex)

function sprite(ctx,index,x,y,width,reverse=false,angle=0) {
  const sheet = index===2 || index===3 ? raptors : actors
  if (!sheet.naturalWidth) {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.font = Math.min(96,width*.65)+'px sans-serif'
    ctx.fillText(['🚙','🦕','🦖','🦖','🪨'][index],x,y)
    ctx.restore()
    return
  }
  const box = boxes[index]
  const height = width * box[3]/box[2]
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(reverse ? -1 : 1,1)
  ctx.drawImage(sheet,...box,-width/2,-height,width,height)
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
  strikes[1].hidden = playerCount === 1
  lives = 3
  round = 1
  resetWave()
  chaseFrame()
}

function resetWave() {
  elapsed = 0
  fighters = ready.map((_,i)=>({hit:null,arrival:1.75+i*.38}))
}

function inRange(fighter) {
  return fighter.hit === null && elapsed >= fighter.arrival && elapsed < fighter.arrival+1.9-round*.18
}

function strike(i) {
  if (screen !== 'chase' || get('breakTime').open || i >= playerCount) return
  if (!ready.every(Boolean)) {
    ready[i] = true
    return
  }
  if (inRange(fighters[i])) {
    fighters[i].hit = elapsed
    effect('hit')
  }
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
    if (beach.naturalWidth) ctx.drawImage(beach,0,0,1280,720)
    else {
      ctx.fillStyle = '#164967'
      ctx.fillRect(0,0,1280,720)
    }
    ctx.restore()
  }
  const floor = 585+Math.sin(elapsed*20)*3
  sprite(ctx,0,158+25*Math.sin(elapsed*3),floor,390)
  sprite(ctx,1,804,floor,915)
  get('score').textContent = active
    ? 'Волна '+round+'/3   ·   '+ '♥'.repeat(lives)+'   ·   Удар по жёлтому сигналу!'
    : playerCount === 1 ? 'Нажмите A или кнопку Шустрика' : 'Нажмите обе кнопки готовности'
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
    if (round === 3) playScene(0,()=>enterWorld(0))
    else {
      round++
      resetWave()
    }
  } else if (fighters.some(f=>f.hit===null && elapsed>=f.arrival+1.9-round*.18)) {
    lives--
    if (lives) resetWave()
    else result('Охотники догнали вас','Нажмите, когда кнопка станет жёлтой.','Ещё раз',startChase)
  }
}

function chooseTeam(firstLevel = 0) {
  show('selection')
  levelIndex = Number.isInteger(firstLevel) ? firstLevel : 0
  selected = []
  get('cast').replaceChildren()
  get('prompt').textContent = playerCount === 1 ? 'Выбери героя' : 'Игрок 1, выбери героя'
  names.forEach((name,index) => {
    const card = document.createElement('button')
    card.setAttribute('aria-label',name)
    const caption = document.createElement('span')
    caption.textContent = name
    card.append(caption)
    card.style.backgroundPosition = (index%4*100/3)+'% '+[9,37,65,93][Math.floor(index/4)]+'%'
    if (index<2) {
      card.style.backgroundImage = 'url(raptors.png)'
      card.style.backgroundSize = '230% auto'
      card.style.backgroundPosition = index===0?'100% 0%':'100% 92%'
    }
    card.onclick = () => {
      selected.push(index)
      card.disabled = true
      if (selected.length === playerCount) startExpedition()
      else get('prompt').textContent = 'Игрок 2, выбери героя'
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
  return {panel,title,ctx:canvas.getContext('2d')}
})

const stageDuration = 30
const stageCount = 10
let stage, stageStart, task, stars, bonus, rescued
const tasks = {
  search: 'Найдите всех друзей в зелёных кругах',
  chase: 'Догоните разбежавшихся друзей',
  route: 'Соберите друзей по порядку номеров',
  escort: 'Проводите каждого друга в порт по одному',
  aid: 'Останьтесь рядом с каждым другом на 1,5 секунды',
  relay: 'Догоните друзей по порядку номеров',
  convoy: 'Найдите друзей в темноте и отведите в порт по одному',
  tracking: 'Поймайте беглецов при свете фонаря',
  night: 'Ищите друзей с фонарём. Каждые 6 секунд — вспышка!'
}
const levels = [
  {
    name: 'Берег', tasks: ['search','chase'],
    spots: [[.2,.23],[.76,.22],[.2,.75],[.79,.59]],
    roads: [.35,.64], trails: [], speed: 1.05
  },
  {
    name: 'Тропа', tasks: ['route','route','chase'],
    spots: [[.15,.5],[.45,.17],[.85,.35],[.48,.8],[.8,.62]],
    roads: [.31], trails: [.66], speed: 1.12
  },
  {
    name: 'Переправа', tasks: ['escort','search'],
    spots: [[.19,.18],[.5,.36],[.81,.22],[.16,.65],[.42,.81]],
    roads: [.27,.72], trails: [.31], speed: 1.18
  },
  {
    name: 'Ночной лес', tasks: ['night','night','route'],
    spots: [[.15,.29],[.51,.16],[.83,.24],[.85,.55],[.23,.78],[.52,.68]],
    roads: [.39], trails: [.34,.7], speed: 1.24
  },
  {
    name: 'Шторм', tasks: ['chase','route','night','escort','route'],
    spots: [[.15,.18],[.48,.2],[.86,.19],[.16,.51],[.85,.5],[.19,.8],[.48,.82]],
    roads: [.32,.66], trails: [.29,.69], speed: 1.3
  },
  {
    name: 'Лазарет', tasks: ['aid','escort','aid','route'],
    spots: [[.16,.22],[.47,.15],[.81,.32],[.27,.68],[.54,.82]],
    roads: [.39,.58], trails: [.34], speed: 1.18
  },
  {
    name: 'Каньон', tasks: ['relay','chase','relay','aid'],
    spots: [[.18,.25],[.52,.17],[.78,.31],[.82,.64],[.58,.8],[.18,.64]],
    roads: [.36], trails: [.25,.7], speed: 1.32
  },
  {
    name: 'Маяк', tasks: ['convoy','night','escort','convoy','aid'],
    spots: [[.17,.23],[.42,.15],[.84,.27],[.18,.52],[.35,.8],[.81,.57]],
    roads: [.29,.67], trails: [.36], speed: 1.34
  },
  {
    name: 'Затмение', tasks: ['tracking','relay','convoy','tracking'],
    spots: [[.18,.19],[.48,.21],[.81,.18],[.16,.57],[.44,.78],[.83,.56]],
    roads: [.37,.66], trails: [.28,.69], speed: 1.35
  },
  {
    name: 'Вулкан', tasks: ['relay','aid','tracking','convoy','chase','route','aid','relay','tracking','convoy'],
    spots: [[.17,.18],[.47,.16],[.83,.2],[.16,.47],[.82,.51],[.22,.81],[.54,.82]],
    roads: [.34,.61], trails: [.29,.72], speed: 1.42
  }
]

levels.forEach((level,i)=>get('levelChoice').add(new Option((i+1)+'. '+level.name,i)))

function isEscort() {
  return task==='escort' || task==='convoy'
}

function inOrder() {
  return task==='route' || task==='relay'
}

function updatePatrols() {
  patrols.forEach((car,i) => {
    const position = .5 + .36*Math.sin(elapsed*car.speed+i*Math.PI/2)
    if (car.vertical) car.y = position
    else car.x = position
  })
}

function startStage(number) {
  const level = levels[levelIndex]
  stage = number
  stageStart = elapsed
  task = level.tasks[stage % level.tasks.length]
  bonus = null
  rescued = 0
  for (const player of players) player.score = 0
  const remaining = names.map((_,i)=>i).filter(i=>!selected.includes(i))
  const spots = level.spots.slice()
  const count = isEscort() ? 2+playerCount : spots.length
  allies = Array.from({length:count},(_,i)=>{
    const [x,y] = spots.splice(Math.floor(Math.random()*spots.length),1)[0]
    const index = remaining.splice(Math.floor(Math.random()*remaining.length),1)[0]
    const originX = stage%2 ? 1-x : x
    const originY = stage%4 >= 2 ? 1-y : y
    return {index,x:originX,y:originY,originX,originY,order:i+1,aid:0}
  })
  patrols = [
    ...level.roads.map(y=>({y:stage%2 ? 1-y : y,vertical:false})),
    ...level.trails.map(x=>({x:stage%3 ? x : 1-x,vertical:true}))
  ]
  patrols.forEach((car,i)=>{ car.speed = level.speed * (.56+stage*.025) + i*.06 })
  updatePatrols()
}

function startExpedition() {
  show('expedition')
  get('maps').classList.toggle('solo',playerCount === 1)
  maps[1].panel.hidden = playerCount === 1
  lives = 5
  stars = 0
  players = selected.map((index,i)=>({index,x:.42+i*.16,y:.48,immune:3,passenger:null}))
  startStage(0)
}

function placeBonus() {
  const spots = levels[levelIndex].spots.filter(([x,y])=>
    players.every(p=>distance(p,{x,y})>.23))
  const [x,y] = spots[Math.floor(Math.random()*spots.length)]
  bonus = {x,y}
}

window.addEventListener('keydown',event => {
  if (get('breakTime').open) return
  if (screen === 'chase' && ['KeyA','KeyL'].includes(event.code)) {
    if (!event.repeat) strike(event.code==='KeyA'?0:1)
  }
  if (screen !== 'expedition') return
  controls.forEach((group,groupIndex)=>{
    if (!group.includes(event.code)) return
    const i = playerCount === 1 ? 0 : groupIndex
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
  const [left,right,up,down] = controls[i].map((code,direction)=>
    Number(keys.has(code) || (playerCount === 1 && keys.has(controls[1][direction]))))
  const dx = player.goal ? player.goal.x-player.x : right-left
  const dy = player.goal ? player.goal.y-player.y : down-up
  const scale = Math.min(1,dt*.24/(Math.hypot(dx,dy)||1))
  player.x = Math.min(.93,Math.max(.07,player.x+dx*scale))
  player.y = Math.min(.91,Math.max(.09,player.y+dy*scale))
  if (elapsed>player.immune && patrols.some(car=>distance(player,car)<.063)) {
    effect('hit')
    lives--
    player.immune = elapsed+4
    player.x = .42+i*.16
    player.y = .48
    player.goal = null
    return
  }
  if (bonus && distance(player,bonus)<.075) {
    effect('pop')
    stars++
    if (stars%3 === 0) lives = Math.min(5,lives+1)
    placeBonus()
  }
  if (player.passenger) {
    if (distance(player,port)<.105) {
      player.passenger = null
      rescued++
    }
    return
  }
  const found = allies.findIndex((friend,index)=>
    (!inOrder() || index===0) && distance(friend,player)<.081)
  if (found>=0 && !needsPartner(player)) {
    if (task==='aid') {
      allies[found].aid += dt
      if (allies[found].aid<1.5) return
    }
    player.score++
    effect('pop')
    const [friend] = allies.splice(found,1)
    if (isEscort()) player.passenger = friend
    else rescued++
  }
}

function needsPartner(player) {
  return playerCount === 2 && allies.length === 1 && players.some(p=>p.score===0) && player.score>0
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
  if (i<2 && raptors.naturalWidth) {
    ctx.fillStyle = '#164967'
    ctx.fill()
    ctx.drawImage(raptors,792,boxes[i+2][1],460,460,-radius,-radius,2*radius,2*radius)
  } else if (team.naturalWidth) {
    ctx.drawImage(team,314*(i%4)+54,100+276*Math.floor(i/4),205,205,-radius,-radius,2*radius,2*radius)
  } else {
    ctx.fillStyle = color
    ctx.fill()
    ctx.fillStyle = '#092331'
    ctx.fillText(names[i][0],0,10)
  }
  ctx.restore()
}

function advanceStage(dt) {
  updatePatrols()
  if (['chase','relay','tracking'].includes(task)) {
    for (const friend of allies) {
      const angle = elapsed*1.6+friend.order
      friend.x = friend.originX+.067*Math.cos(angle)
      friend.y = friend.originY+.067*Math.sin(angle)
    }
  }
  for (const [i,player] of players.entries()) {
    move(player,i,dt)
    if (lives<=0) return false
  }
  if (allies.length || players.some(p=>p.passenger)) return false
  if (elapsed-stageStart < stageDuration) {
    if (!bonus) placeBonus()
    return false
  }
  if (stage+1 === stageCount) {
    bonus = null
    return true
  }
  lives = Math.min(5,lives+1)
  startStage(stage+1)
  return false
}

function drawTargets(ctx,player) {
  const dark = ['night','convoy','tracking'].includes(task) && (elapsed-stageStart)%6 > 1.2
  if (dark) {
    const x = player.x*720
    const y = player.y*720
    const shade = ctx.createRadialGradient(x,y,95,x,y,185)
    shade.addColorStop(0,'#04132a00')
    shade.addColorStop(1,'#04132aeb')
    ctx.fillStyle = shade
    ctx.fillRect(0,0,720,720)
  }
  for (const friend of allies) {
    if (dark && distance(friend,player)>.24) continue
    const locked = inOrder() && friend!==allies[0]
    portrait(ctx,friend,locked?'#adc2d4':'#7eff63',35+3*Math.sin(5*elapsed))
    if (friend.aid>0) {
      ctx.beginPath()
      ctx.arc(friend.x*720,friend.y*720,51,-Math.PI/2,Math.PI*(2*friend.aid/1.5-.5))
      ctx.strokeStyle = '#ffdb24'
      ctx.lineWidth = 9
      ctx.stroke()
    }
    if (inOrder()) {
      ctx.fillStyle = '#04233c'
      ctx.fillRect(friend.x*720,friend.y*720-46,38,38)
      ctx.fillStyle = locked?'white':'#7eff63'
      ctx.fillText(friend.order,friend.x*720+19,friend.y*720-15)
    }
  }
  if (bonus) {
    ctx.font = 'bold 76px sans-serif'
    ctx.lineWidth = 9
    ctx.strokeStyle = '#502802'
    ctx.fillStyle = '#ffdf30'
    ctx.strokeText('★',bonus.x*720,bonus.y*720+25)
    ctx.fillText('★',bonus.x*720,bonus.y*720+25)
  }
}

function mapFrame(dt) {
  const active = ready.every(Boolean)
  const evacuate = active && advanceStage(dt)
  const seconds = Math.max(0,Math.ceil(stageDuration-(elapsed-stageStart)))
  const remaining = (stageCount-stage-1)*stageDuration+seconds
  const clock = Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
  const prompt = playerCount === 1 ? 'Коснитесь карты' : 'Коснитесь обеих карт'
  const total = rescued+allies.length+players.filter(p=>p.passenger).length
  let goal = tasks[task]+' · '+rescued+'/'+total
  if (bonus) goal = 'Собирайте звёзды · 3 ★ дают 1 ♥'
  if (evacuate) goal = playerCount===1 ? 'Возвращайтесь в порт!' : 'Вместе в порт!'
  get('mission').textContent = (levelIndex+1)+'. '+levels[levelIndex].name+' · Этап '+(stage+1)+'/'+stageCount+
    ' · '+clock+' · '+'♥'.repeat(Math.max(0,lives))+' · ★ '+stars
  get('objective').textContent = active ? goal+(seconds ? ' · '+seconds+' с' : '') : prompt+' · Обходите джипы!'
  players.forEach((player,i)=>{
    const {title,ctx} = maps[i]
    const count = player.passenger ? 'В порт!' : needsPartner(player) ? 'Ход напарника' : player.score
    const input = playerCount === 1 ? 'WASD / ← ↑ ↓ →' : i ? '← ↑ ↓ →' : 'WASD'
    title.textContent = names[player.index]+' · '+input+' · '+count+(ready[i]&&!active?' ✓':'')
    if (island.naturalWidth) ctx.drawImage(island,0,0,720,720)
    else {
      ctx.fillStyle = '#176357'
      ctx.fillRect(0,0,720,720)
    }
    ctx.fillStyle = evacuate || player.passenger ? '#007a4c' : '#05223a'
    ctx.fillRect(473,550,120,54)
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.font = 'bold 34px sans-serif'
    ctx.fillText('Порт',533,589)
    drawTargets(ctx,player)
    for (const car of patrols) sprite(ctx,0,car.x*720,car.y*720+24,90)
    for (const j of playerCount === 1 ? [0] : [1-i,i]) {
      const p = players[j]
      ctx.globalAlpha = elapsed<p.immune ? .55 : 1
      portrait(ctx,p,colors[j],i===j?38:29)
      ctx.globalAlpha = 1
    }
  })
  if (lives<=0) result('Нас заметили!','Обходите джипы, пока они патрулируют дорогу.','Повторить поиск',startExpedition)
  else if (evacuate && players.every(p=>distance(p,port)<.105)) {
    if (levelIndex+1 < levels.length) {
      result('Уровень '+(levelIndex+1)+' пройден!', 'Собрано звёзд — '+stars+'. Дальше — '+levels[levelIndex+1].name+'.','Уровень '+(levelIndex+2),()=>{
        playScene(levelIndex%worlds.length,()=>{
          levelIndex++
          startExpedition()
        })
      })
    } else {
      result('Команда спасена!', 'Все уровни пройдены!', 'Новая команда',chooseTeam)
    }
  }
}

setupBeacon()
let previous = performance.now()
function frame(now) {
  const dt = Math.min(.05,(now-previous)/1000)
  previous = now
  if (!get('breakTime').open) {
    if (screen==='home' || ready.every(Boolean)) elapsed+=dt
    if (screen==='home') menuFrame()
    if (screen==='chase') chaseFrame()
    if (screen==='expedition') mapFrame(dt)
    if (screen==='wild') wildFrame(dt)
    if (screen==='trail') trailFrame()
    if (screen==='cartoon') cartoonFrame()
  }
  requestAnimationFrame(frame)
}
if (get('solo').disabled) {
  get('solo').disabled = false
  get('solo').textContent = 'Играть одному'
  get('solo').click()
}
requestAnimationFrame(frame)
