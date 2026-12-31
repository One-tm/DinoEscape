const fireKeys = ['KeyH','KeyL']
const maxHearts = 5

function setupArena() {
  const t = trail
  t.heroes.forEach((hero,i)=>Object.assign(hero,{
    at:i?32:18,score:0,shield:3,stun:0,power:0,reload:[0,0],
    hearts:maxHearts,aim:i?-1:1,fireAt:0,trigger:false
  }))
  const occupied = new Set([18,32,t.exit,t.star,...t.items.keys(),...t.waves])
  if (t.mode==='carry') occupied.add(t.base)
  t.amber = new Set([...t.paths].filter(cell=>!occupied.has(cell)))
  t.boosts = new Set()
  const spots = [...t.amber]
  for (const fraction of [.2,.5,.8]) {
    const cell = spots[Math.floor(spots.length*fraction)]
    t.boosts.add(cell)
    t.amber.delete(cell)
  }
  t.soft = new Set()
  for (let cell=18;cell<169;cell++) {
    if (cell%17===0 || cell%17===16 || t.paths.has(cell)) continue
    if ([1,17].some(d=>t.paths.has(cell-d) && t.paths.has(cell+d))) t.soft.add(cell)
  }
  t.monsters = [154,168,92,86].slice(0,2+Math.floor(t.chapter/8)).map((home,i)=>({
    home,at:home,next:1+i*.35,away:0,previous:null,paid:false
  }))
  t.devices = []
  t.flashes = []
  t.beams = []
  t.bursts = []
  t.best = journal.records?.[t.id] || 0
  get('arenaScore').replaceChildren()
  t.heroes.forEach((hero,i)=>{
    const label = document.createElement('span')
    label.style.color = colors[i]
    get('arenaScore').append(label)
  })
}

function collectAmber(hero) {
  if (trail.amber.delete(hero.at)) {
    hero.score+=10
    effect('pop')
  }
  if (trail.boosts.delete(hero.at)) {
    hero.power = elapsed+7
    effect('spring')
  }
}

function placeDevice(i,kind) {
  const hero = trail.heroes[i]
  if (!hero.hearts || hero.stun>elapsed || hero.reload[kind]>elapsed || trail.devices.some(d=>d.at===hero.at)) return
  hero.reload[kind] = elapsed+(kind?6:3)
  trail.devices.push({at:hero.at,owner:i,kind,end:elapsed+(kind?9:1.6)})
  effect('snap')
}

function catchMonster(monster,hero) {
  trail.bursts.push({at:monster.at,end:elapsed+.4})
  if (!monster.paid) hero.score+=100
  monster.paid = true
  monster.away = elapsed+6
  monster.next = monster.away+.6
  monster.at = monster.home
  monster.previous = null
  effect('squeak')
}

function stunHero(hero) {
  if (!hero.hearts || hero.shield>elapsed) return
  hero.hearts--
  hero.stun = elapsed+(hero.hearts ? .85 : 5)
  hero.shield = elapsed+3
  hero.score = Math.max(0,hero.score-40)
  effect('hit')
}

function fireBeam(hero,i) {
  hero.fireAt = elapsed+.42
  let cell = hero.at
  while (true) {
    const monster = trail.monsters.find(m=>m.away<=elapsed && m.at===cell)
    if (monster) {
      catchMonster(monster,hero)
      break
    }
    if (!trail.paths.has(cell+hero.aim)) break
    cell+=hero.aim
  }
  trail.beams.push({from:hero.at,to:cell,owner:i,end:elapsed+.14})
  effect('blast')
}

function explode(device) {
  const cells = new Set([device.at])
  for (const step of trailSteps) {
    for (let distance=1;distance<=2;distance++) {
      const cell = device.at+step*distance
      const brick = trail.soft.delete(cell)
      if (brick) trail.paths.add(cell)
      if (!trail.paths.has(cell)) break
      cells.add(cell)
      if (brick) break
    }
  }
  trail.flashes.push({cells,end:elapsed+.32})
  for (const hero of trail.heroes) if (cells.has(hero.at)) stunHero(hero)
  for (const monster of trail.monsters) {
    if (monster.away<=elapsed && cells.has(monster.at)) catchMonster(monster,trail.heroes[device.owner])
  }
  effect('blast')
}

function moveMonster(monster,i) {
  const t = trail
  const active = t.heroes.filter(hero=>hero.hearts)
  const target = active[i%active.length]
  const choices = trailSteps.map(d=>monster.at+d).filter(cell=>t.paths.has(cell))
  const distance = cell=>Math.abs(cell%17-target.at%17)+Math.abs(Math.floor(cell/17)-Math.floor(target.at/17))
  const forward = choices.length>1 ? choices.filter(cell=>cell!==monster.previous) : choices
  if (target.power>elapsed) forward.sort((a,b)=>distance(b)-distance(a))
  else if (i%2===0) forward.sort((a,b)=>distance(a)-distance(b))
  monster.previous = monster.at
  monster.at = i%2 && target.power<=elapsed ? forward[Math.floor(Math.random()*forward.length)] : forward[0]
  monster.next = elapsed+.49-t.chapter*.006+i*.03
}

function updateArena() {
  const t = trail
  t.beams = t.beams.filter(beam=>beam.end>elapsed)
  t.bursts = t.bursts.filter(burst=>burst.end>elapsed)
  t.heroes.forEach((hero,i)=>{
    if (!hero.hearts && elapsed>=hero.stun) {
      hero.hearts = maxHearts
      hero.at = i?32:18
      hero.shield = elapsed+3
    }
    const firing = hero.trigger || keys.has(fireKeys[i]) || (playerCount===1 && keys.has(fireKeys[1]))
    if (firing && hero.hearts && elapsed>=hero.stun && elapsed>=hero.fireAt) fireBeam(hero,i)
    hero.trigger = false
  })
  t.flashes = t.flashes.filter(f=>f.end>elapsed)
  for (const device of t.devices) {
    if (!device.kind && device.end<=elapsed) explode(device)
  }
  t.devices = t.devices.filter(device=>device.end>elapsed)
  t.monsters.forEach((monster,i)=>{
    if (monster.away>elapsed || !t.heroes.some(hero=>hero.hearts)) return
    for (let step=0;step<2;step++) {
      const net = t.devices.find(d=>d.kind && d.at===monster.at)
      if (net) {
        t.devices.splice(t.devices.indexOf(net),1)
        return catchMonster(monster,t.heroes[net.owner])
      }
      const touching = t.heroes.filter(hero=>hero.hearts && hero.at===monster.at)
      const hunter = touching.find(hero=>hero.power>elapsed)
      if (hunter) return catchMonster(monster,hunter)
      touching.forEach(stunHero)
      if (step || monster.next>elapsed || !t.heroes.some(hero=>hero.hearts)) break
      moveMonster(monster,i)
    }
  })
  t.heroes.forEach((hero,i)=>{
    const timer = hero.power>elapsed?' ⚡'+Math.ceil(hero.power-elapsed):''
    const record = playerCount===1?' · Рекорд '+Math.max(t.best,hero.score):''
    const health = hero.hearts?' ♥ '+hero.hearts:' ⏳ '+Math.ceil(hero.stun-elapsed)
    get('arenaScore').children[i].textContent = names[i]+health+' · '+hero.score+timer+record
    hero.reload.forEach((time,k)=>{
      const button = get('arrows').children[i].children[4+k]
      button.disabled = time>elapsed
      button.textContent = time>elapsed?Math.ceil(time-elapsed):['💣','🕸️'][k]
    })
  })
}

function arenaResult(next) {
  const t = trail
  const finishers = t.heroes.filter(hero=>hero.at===t.exit && hero.stun<=elapsed)
  finishers.forEach(hero=>hero.score+=150)
  const [first,second] = t.heroes
  let title = 'Лабиринт пройден!'
  let detail = t.heroes.map((hero,i)=>names[i]+' — '+hero.score).join(' · ')
  if (second) {
    title = first.score===second.score?'Ничья!':'Победил '+names[Number(second.score>first.score)]+'!'
  } else {
    if (first.score>t.best) title = 'Новый рекорд!'
    journal.records ??= {}
    journal.records[t.id] = Math.max(t.best,first.score)
    detail+=' · Рекорд '+journal.records[t.id]
  }
  detail+=' · Финиш +150 — '+finishers.map(hero=>names[t.heroes.indexOf(hero)]).join(', ')
  result(title,detail,'Дальше',next)
}

function drawArenaFloor(tile,icon) {
  for (const cell of trail.soft) icon(cell,'🧱',43)
  for (const cell of trail.amber) {
    tile(cell,14,7,'#ad510f')
    tile(cell,10,5,'#ffb700',-1)
  }
  for (const cell of trail.boosts) icon(cell,'⚡',35+4*Math.sin(elapsed*6))
}

function drawArenaActors(ctx,x,y,tile,icon) {
  for (const device of trail.devices) {
    tile(device.at,48,14,colors[device.owner])
    icon(device.at,device.kind?'🕸️':'💣',device.end-elapsed<.6?44:34)
  }
  trail.monsters.forEach((monster,i)=>{
    if (monster.away>elapsed) return
    ctx.save()
    ctx.translate(x(monster.at),y(monster.at)+3*Math.sin(elapsed*7+i))
    function oval(dx,dy,w,h,color) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(dx,dy,w,h,0,0,Math.PI*2)
      ctx.fill()
    }
    const skin = ['#e84747','#20b492','#ff7b12','#3796ee'][i]
    oval(0,3,24,21,'#342239')
    oval(0,1,21,19,skin)
    for (const side of [-1,1]) {
      oval(side*14,-15,6,9,skin)
      oval(side*9,-3,8,9,'white')
      oval(side*8,-2,4,5,'#191a33')
      oval(side*12,19,8,4,'#342239')
    }
    oval(0,11,7,3,'#342239')
    ctx.restore()
  })
  for (const flash of trail.flashes) {
    for (const cell of flash.cells) tile(cell,54,13,'#ff7819df')
  }
  for (const beam of trail.beams) {
    ctx.beginPath()
    ctx.moveTo(x(beam.from),y(beam.from))
    ctx.lineTo(x(beam.to),y(beam.to))
    ctx.strokeStyle = '#12243c'
    ctx.lineWidth = 12
    ctx.stroke()
    ctx.strokeStyle = colors[beam.owner]
    ctx.lineWidth = 7
    ctx.stroke()
  }
  for (const burst of trail.bursts) icon(burst.at,'💥',36+60*(burst.end-elapsed))
}
