const worlds = [
  {name:'Лагуна', item:'🥥', top:'#ffde83', rock:'#a85829', rule:'Перепрыгивайте крабов'},
  {name:'Водопады', item:'🍌', top:'#9ee642', rock:'#784327', rule:'Ловите движущиеся лианы'},
  {name:'Каньон', item:'🌵', top:'#ffb349', rock:'#a3371d', rule:'В полёте ветер меняет направление'},
  {name:'Грот', item:'💎', top:'#82eaff', rock:'#442889', rule:'Здесь можно прыгать выше'},
  {name:'Ледник', item:'❄️', top:'#edfcff', rock:'#4873b6', rule:'На льду тормозите заранее'},
  {name:'Вулкан', item:'🔥', top:'#ff8030', rock:'#4e253e', rule:'Уворачивайтесь от падающих камней'}
]
const ground = 468
const width = 4800
const pads = [new Set(),new Set()]
const views = []
let panorama, worldIndex, runners, shelves, enemies, loot, collected, quota
let audioContext, audible = true
let sceneIndex, afterScene, beat

function effect(kind) {
  if (!audible || !audioContext) return
  const sounds = {
    jump:[175,590,.16], pop:[560,1380,.105], hit:[165,32,.24],
    squeak:[980,215,.27], spring:[90,940,.36], blast:[690,68,.11], snap:[265,90,.07]
  }
  const [from,to,length] = sounds[kind]
  const start = audioContext.currentTime
  const osc = audioContext.createOscillator()
  const gain = audioContext.createGain()
  osc.type = kind==='hit' ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(from,start)
  osc.frequency.exponentialRampToValueAtTime(to,start+length)
  gain.gain.setValueAtTime(0,start)
  gain.gain.linearRampToValueAtTime(.13,start+.008)
  gain.gain.exponentialRampToValueAtTime(.0001,start+length)
  osc.connect(gain).connect(audioContext.destination)
  osc.start(start)
  osc.stop(start+length)
}

function enableAudio() {
  if (!audible || !window.AudioContext) return
  audioContext ??= new AudioContext()
  if (audioContext.state==='suspended') audioContext.resume()
}

function releasePads() {
  pads.forEach(pad=>pad.clear())
}

function setupAdventure() {
  panorama = loadImage('brick-worlds.png')
  worlds.forEach((world,i)=>get('location').add(new Option((i+1)+'. '+world.name,i)))
  get('location').add(new Option('Погоня','chase'))
  window.addEventListener('pointerdown',enableAudio)
  window.addEventListener('keydown',enableAudio)
  window.addEventListener('blur',releasePads)
  get('sound').onclick = () => {
    audible = !audible
    video.muted = !audible
    get('sound').textContent = audible ? '🔊' : '🔇'
    get('sound').setAttribute('aria-pressed',String(audible))
    enableAudio()
    effect('pop')
  }
  get('forward').onclick = finishScene
  for (let i=0;i<2;i++) {
    const panel = document.createElement('div')
    const canvas = document.createElement('canvas')
    canvas.width = 960
    canvas.height = 540
    panel.append(canvas)
    for (const [action,label] of ['◀','▶','↑','Огонь','🧱','↗','🔨'].entries()) {
      const button = document.createElement('button')
      button.textContent = label
      if (action>=3) button.title = actionLabels[action-3]+' · '+actionKeys[i][action-3].slice(3)
      button.onpointerdown = event => {
        event.preventDefault()
        button.setPointerCapture(event.pointerId)
        pads[i].add(action)
        if (action===2) runners[i].jumpQueued = true
        if (action>=3) runners[i].actions.add(action-3)
        ready[i] = true
      }
      button.onlostpointercapture = () => pads[i].delete(action)
      panel.append(button)
    }
    panel.style.setProperty('--color',colors[i])
    get('views').append(panel)
    views.push({panel,ctx:canvas.getContext('2d')})
  }
  window.addEventListener('keydown',event=>{
    if (screen!=='wild' || get('breakTime').open) return
    const owner = actionKeys.findIndex(group=>group.includes(event.code))
    if (owner>=0 && owner<playerCount) {
      event.preventDefault()
      ready[owner] = true
      keys.add(event.code)
      if (!event.repeat) runners[owner].actions.add(actionKeys[owner].indexOf(event.code))
      return
    }
    const group = controls.findIndex(c=>c.includes(event.code))
    if (group<0 && event.code!=='Space') return
    event.preventDefault()
    const i = playerCount===1 || group<0 ? 0 : group
    ready[i] = true
    if (!event.repeat && ['KeyW','ArrowUp','Space'].includes(event.code)) runners[i].jumpQueued = true
    keys.add(event.code)
  })
}

function enterWorld(index) {
  show('wild')
  worldIndex = index
  get('location').value = String(index)
  views[1].panel.hidden = playerCount===1
  get('views').classList.toggle('pair',playerCount===2)
  runners = ready.map((_,i)=>({
    x:140+i*140,y:ground,vx:0,vy:0,jumps:0,jumpQueued:false,left:false,immune:0
  }))
  collected = 0
  quota = 32+index*4
  lives = 6
  resetCombat()
  shelves = []
  for (let i=0;i<16;i++) {
    const x = 170+i*295
    shelves.push({x,base:x,y:ground-115-((i+index)%3)*23})
    if ((i+index)%3!==0) shelves.push({x:x+115,base:x+115,y:ground-266-(i%2)*30})
  }
  enemies = Array.from({length:6+index},(_,i)=>({base:530+i*(width-800)/(6+index)}))
  loot = shelves.filter((_,i)=>i%2===0).map(shelf=>({shelf,until:0}))
  get('hint').textContent = (playerCount===2?'WAD / ← ↑ →':'A D · W или пробел')+' · Двойной прыжок · 🧱 Строить · ↗ Бросить · 🔨 Ломать · Правила в паузе'
  effect('spring')
  wildFrame(0)
}

function stepRunner(p,i,dt) {
  const pressed = action=>pads[i].has(action) || keys.has(controls[i][action]) ||
    (playerCount===1 && keys.has(controls[1][action]))
  const direction = Number(pressed(1))-Number(pressed(0))
  if (direction) p.left = direction<0
  if (p.jumpQueued && p.jumps<2) {
    p.vy = -690
    p.jumps++
    effect('jump')
  }
  p.jumpQueued = false
  p.vx += (direction*335-p.vx)*Math.min(1,dt*(worldIndex===4?3:25))
  const wind = worldIndex===2 && p.y<ground ? 105*Math.sin(elapsed*1.3) : 0
  const lastX = p.x
  p.x = Math.min(width-50,Math.max(50,p.x+(p.vx+wind)*dt))
  for (const b of bricks) {
    if (p.y>b.y && Math.abs(p.x-b.x)<52 && Math.abs(lastX-b.x)>=52) p.x = lastX
  }
  const lastY = p.y
  p.vy += (worldIndex===3?980:1550)*dt
  p.y += p.vy*dt
  if (p.y<65) {
    p.y = 65
    p.vy = 0
  }
  let floor = ground
  for (const b of bricks) {
    if (Math.abs(p.x-b.x)<52 && lastY<=b.y && p.y>=b.y) floor = Math.min(floor,b.y)
  }
  for (const s of shelves) {
    if (Math.abs(p.x-s.x)<110 && lastY<=s.y && p.y>=s.y) floor = Math.min(floor,s.y)
  }
  if (p.y>=floor) {
    p.y = floor
    p.vy = p.jumps = 0
  }
  for (const item of loot) {
    if (item.until>elapsed || Math.abs(p.x-item.shelf.x)>56 || Math.abs(p.y-item.shelf.y)>55) continue
    collected++
    award(p,25)
    item.until = elapsed+24
    if (collected%5===0) lives = Math.min(6,lives+1)
    effect('pop')
  }
  if (p.immune<=elapsed && enemies.some(e=>Math.abs(p.x-e.x)<46 && Math.abs(p.y-25-e.y)<40)) {
    hurt(p)
  }
}

function backdrop(ctx,index,offset=0) {
  const w = panorama.naturalWidth/2
  const h = panorama.naturalHeight/3
  if (w) {
    ctx.drawImage(panorama,index%2*w+3+offset*(w*.14-6),Math.floor(index/2)*h+3,
      w*.86,h-6,0,0,ctx.canvas.width,ctx.canvas.height)
  } else {
    ctx.fillStyle = '#327da3'
    ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height)
  }
}

function ledge(ctx,x,y,w,world) {
  ctx.fillStyle = world.rock
  ctx.strokeStyle = '#321c31'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(x,y,w,w>960?100:32,14)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = world.top
  ctx.beginPath()
  ctx.roundRect(x,y,w,14,7)
  ctx.fill()
  ctx.fillStyle = '#ffffff6b'
  ctx.fillRect(x+10,y+2,w-20,4)
  const start = Math.max(x,Math.floor((-ctx.getTransform().e-80)/50)*50)
  const end = Math.min(x+w,1020-ctx.getTransform().e)
  for (let bx=start;bx<end;bx+=50) {
    ctx.fillStyle = '#28112d66'
    ctx.fillRect(bx,y,3,w>960?75:30)
    ctx.fillStyle = world.top
    ctx.fillRect(bx+13,y-7,24,9)
    ctx.fillStyle = '#ffffff88'
    ctx.fillRect(bx+14,y-7,22,3)
  }
}

function drawWorld(ctx,hero) {
  const world = worlds[worldIndex]
  const camera = Math.max(0,Math.min(width-960,hero.x-480))
  backdrop(ctx,worldIndex,camera/(width-960))
  ctx.save()
  ctx.translate(-camera,0)
  ctx.textAlign = 'center'
  ctx.font = '44px "Segoe UI Emoji",sans-serif'
  ledge(ctx,-10,ground,width+20,world)
  for (const s of shelves) {
    if (Math.abs(s.x-camera-480)>610) continue
    if (worldIndex===1) {
      ctx.fillStyle = '#335521'
      for (const dx of [-83,83]) ctx.fillRect(s.x+dx,0,6,s.y)
    }
    ledge(ctx,s.x-100,s.y,200,world)
  }
  for (const {shelf,until} of loot) {
    if (until<=elapsed) ctx.fillText(world.item,shelf.x,shelf.y-18+5*Math.sin(elapsed*4))
  }
  for (const e of enemies) ctx.fillText(worldIndex===5?'☄️':'🦀',e.x,e.y+17)
  drawCombat(ctx,camera)
  runners.forEach((p,i)=>{
    ctx.fillStyle = colors[i]
    ctx.beginPath()
    ctx.ellipse(p.x,p.y,44,6,0,0,Math.PI*2)
    ctx.fill()
    ctx.globalAlpha = p.immune>elapsed ? .55 : 1
    sprite(ctx,2+i,p.x,p.y,154,p.left,Math.sin(elapsed*18)*p.vx*.00017)
    ctx.globalAlpha = 1
    drawGear(ctx,p)
  })
  ctx.restore()
  ctx.fillStyle = '#032239d9'
  ctx.fillRect(0,0,960,73)
  ctx.fillStyle = colors[runners.indexOf(hero)]
  ctx.font = 'bold 25px sans-serif'
  ctx.fillText(names[runners.indexOf(hero)],16,30)
  ctx.fillStyle = '#ffffff55'
  ctx.fillRect(185,19,740,6)
  for (const item of loot) {
    if (item.until<=elapsed) ctx.fillRect(185+740*item.shelf.x/width,14,6,16)
  }
  ctx.fillStyle = '#ffdb24'
  ctx.fillRect(180+740*hero.x/width,10,12,24)
  drawScore(ctx,hero)
}

function wildFrame(dt) {
  const active = ready.every(Boolean)
  if (worldIndex===1) {
    for (const shelf of shelves) {
      const nextX = shelf.base+65*Math.sin(elapsed*1.8+shelf.base)
      for (const p of runners) {
        if (p.y===shelf.y && Math.abs(p.x-shelf.x)<110) p.x += nextX-shelf.x
      }
      shelf.x = nextX
    }
  }
  enemies.forEach((e,i)=>{
    e.x = e.base+150*Math.sin(elapsed*(.85+worldIndex*.1)+i)
    e.y = worldIndex===5 ? (elapsed*235+i*197)%570 : ground-22
  })
  if (active) {
    runners.forEach((p,i)=>stepRunner(p,i,dt))
    updateCombat(dt)
  }
  runners.forEach((p,i)=>drawWorld(views[i].ctx,p))
  const left = Math.max(0,Math.ceil(300-elapsed))
  const clock = Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
  const world = worlds[worldIndex]
  const label = !active && playerCount===2 ? 'Оба игрока, нажмите движение' : world.name+' · '+clock
  get('progress').textContent = label+' · '+world.item+' '+collected+'/'+quota+' · ♥ '+Math.max(0,lives)
  if (lives<=0) result('Попались!', standings(), 'Ещё раз',()=>enterWorld(worldIndex))
  else if (!left && collected>=quota) {
    playScene(worldIndex,()=>{
      if (worldIndex+1<worlds.length) result('Уровень пройден!',standings(),'Дальше',()=>enterWorld(worldIndex+1))
      else result('Побег удался!', standings(), 'В меню',()=>show('home'))
    })
  }
}

const jokes = [
  ['🥥','Кокосовый волейбол!','Эй! Я же судья!'],
  ['🍌','Смотри, как я умею!','А тормоза где?!'],
  ['🌵','Давай обнимемся!','Лучше помашем…'],
  ['💎','Закажем дискотеку?','Я сам диско-шар!'],
  ['⛄','Я слепил тебе брата!','А почему у него мой нос?'],
  ['🍿','Кто бросил кукурузу в вулкан?','Ещё ведёрко!']
]

function playScene(index,next) {
  show('cartoon')
  ready.fill(true)
  sceneIndex = index
  afterScene = next
  beat = -1
  cartoonFrame()
}

function finishScene() {
  if (screen==='cartoon') afterScene()
}

function cartoonFrame() {
  if (elapsed>=5.6) return finishScene()
  const ctx = get('scene').getContext('2d')
  const t = elapsed
  const [prop,first,last] = jokes[sceneIndex]
  const punch = Math.max(0,t-2.6)
  const turn = Math.min(1,punch*1.6)
  const bounce = Math.abs(Math.sin(t*4.8))
  const cue = Math.floor(t/.65)
  if (cue!==beat) {
    beat = cue
    effect(cue===4?'hit':cue%2?'squeak':'spring')
  }
  backdrop(ctx,sceneIndex)
  ledge(ctx,-10,615,1300,worlds[sceneIndex])
  let x = 310, y = 610, angle = 0, right = 970
  let px = 640, py = 555
  switch (sceneIndex) {
    case 0:
      px = 640+300*Math.cos(t*4.8)
      py = 415-230*bounce
      y -= 42*bounce
      break
    case 1:
      x += Math.min(315,120*t)+turn*240
      angle = -turn*1.5
      y -= 110*turn
      right += turn*145
      break
    case 2:
      x += Math.min(t*90,230)-turn*340
      right -= Math.min(t*90,230)-turn*340
      py -= 180*turn
      y -= 110*Math.sin(turn*Math.PI)
      break
    case 3:
      angle = punch*7
      y -= turn*240
      py = 290+80*bounce
      ctx.fillStyle = 'hsla('+cue*57+',90%,55%,.25)'
      ctx.fillRect(0,0,1280,720)
      break
    case 4:
      py = 545-150*turn
      px += 130*turn
      ctx.font = '85px sans-serif'
      ctx.fillText('🥕',875-150*turn,470-100*turn)
      right += 70*turn
      break
    case 5:
      ctx.font = '55px sans-serif'
      for (let i=0;i<24;i++) ctx.fillText('🍿',(i*379)%1280,(t*320+i*43)%720)
      y -= 110*bounce
      break
  }
  sprite(ctx,2,x,y,420,false,angle+.045*Math.sin(t*8))
  sprite(ctx,3,right,610-55*bounce,420,true,.11*Math.cos(t*8))
  ctx.textAlign = 'center'
  ctx.font = (sceneIndex===4?180:106)+'px sans-serif'
  ctx.fillText(prop,px,py+38)
  ctx.font = 'bold 43px Trebuchet MS, sans-serif'
  ctx.fillStyle = '#fff7da'
  ctx.beginPath()
  ctx.roundRect(145,84,990,83,40)
  ctx.fill()
  ctx.fillStyle = '#132c44'
  ctx.fillText(punch?last:first,640,140,950)
}
