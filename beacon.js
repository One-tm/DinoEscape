const chapters = [
  ['Письмо в бутылке','Маяк погас. На берег выбросило записку «Мы в тумане! Ищите нас по перьям». А вместо подписи — отпечаток клюва.','🪶'],
  ['Кто пищит в песке?','Под перьями дрожат яйца. Их унесло приливом из гнезда на скале. Скорее вернём их в тепло!','🥚'],
  ['Следы задом наперёд','Из скорлупки выглянул Пик. «Я знаю дорогу!» Он пятится к воде и оставляет следы. Хорошо, что Бублик их пронумеровал.','🐾'],
  ['Крабья почта','Крабы прячут письма под ракушками. На каждом письме половинка печати. Соединим их и узнаем, куда поплыли родители Пика.','🐚'],
  ['Лестница из брызг','Письма промокли. Видны только слова «шесть огней» и рисунок водопада. За струями блестят медные детали.','⚙️'],
  ['Колесо вверх ногами','Водяное колесо крутится назад! Пик признаётся, что чихнул прямо в шестерёнки. Расставим детали по схеме.','🔩'],
  ['Хор лягушек','Колесо заработало, и пруд начал наполняться. Перенесём маленьких певцов на кочки, пока они не промочили ноты.','🐸'],
  ['Зелёный огонь','Лягушки поют дуэтом. Кто найдёт все пары, тому они покажут первый огонь и тайную тропу в каньон.','🍃'],
  ['Ветер с секретом','В каньоне застряли воздушные змеи. На хвостах записаны слова капитана маяка. Соберём послание по порядку.','🪁'],
  ['Посылка с неба','«Пожалуйста, верните мой обед!» Капитан потерял корзинки во время бури. Пик уже доел одну.','🍎'],
  ['Сад на камнях','В корзинках остались семена. Найдём каждому ростку близнеца. Вдвоём они удержат песок даже в сильный ветер.','🌵'],
  ['Солнечная мельница','Цветы повернулись к скале. Там спрятан второй огонь! Чтобы зажечь его, нужно поймать солнечных зайчиков.','☀️'],
  ['Подземные звёзды','Луч уходит под землю. У входа в грот Пик услышал писк. Светлячки потеряли дорогу к своему фонарю.','✨'],
  ['Чьё это эхо?','«Мама!» — крикнул Пик. «Амам!» — ответила пещера. Найдём, какие кристаллы отзываются друг другу.','💎'],
  ['Карта на потолке','Свет кристаллов проявил созвездие в форме крыла. Скопируем его на карту, пока облака не закрыли луну.','🌟'],
  ['Лунный замок','У двери шесть замочных скважин и ни одной ручки. Повернём ключи по порядку. За дверью горит третий огонь.','🔑'],
  ['Снежные двойники','На леднике нас встречают два одинаковых капитана! Один из них снеговик. Найдём остальные пары, чтобы рассмешить настоящего.','⛄'],
  ['Потерянный компас','Капитан рассказывает, как буря разбила линзу маяка. Стрелка компаса тянется к осколкам во льду.','🔷'],
  ['Мост через облака','За пропастью мелькнули крылья! Соберём мост из ледяных ступенек. Первая уже помечена единицей.','❄️'],
  ['Огонёк подо льдом','Четвёртый огонь замёрз. Отнесём к нему кружки горячего какао. Одну для огня, остальные для команды!','☕'],
  ['Пекарня вулкана','Вулкан пыхтит и пахнет булочками. В старой печи капитана ещё тлеют угольки для пятого огня.','🔥'],
  ['Башня в тумане','Пять лучей упёрлись в башню. Ступени винтовой лестницы разлетелись по острову. Восстановим их снизу вверх.','🪜'],
  ['Починка линзы','Осколки звенят, когда рядом вторая половинка. Пик держит лампу. Осталось собрать стекло, и мы увидим море.','💎'],
  ['Шестой луч','Лампа пуста! Пик открывает клюв, и из него вылетает искорка. Шестой огонь всё это время путешествовал с нами. Доставим искры к маяку!','✨']
]
const trailModes = ['find','carry','order','pairs']
const trailSteps = [-1,1,-17,17]
const saveKey = 'dino.beacon.v1'
let trail, journal = {chapter:0,rooms:{},stars:[]}, canSave = true

function setupBeacon() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey))
    if (saved && chapters[saved.chapter] && saved.rooms && Array.isArray(saved.stars)) journal = saved
  } catch { canSave = false }
  const book = get('book')
  const select = get('chapter')
  chapters.forEach(([name],i)=>select.add(new Option((i+1)+'. '+name,i)))
  select.onchange = () => {
    const done = journal.rooms[select.value] || 0
    get('story').textContent = chapters[select.value][1]
    get('record').textContent = (done===5?'Пройдено · Сыграть снова':'Участок '+(done+1)+' из 5')+
      ' · ⭐ '+journal.stars.length+'/120'+(canSave?'':' · Сохранение доступно только до закрытия страницы')
  }
  get('beacon').onclick = () => {
    book.returnValue = ''
    select.value = journal.chapter
    select.onchange()
    book.showModal()
  }
  book.onclose = () => {
    if (!book.returnValue) return
    playerCount = Number(book.returnValue)
    const chapter = Number(select.value)
    enterTrail(chapter,(journal.rooms[chapter] || 0)%5)
  }
  const arenaKeys = controls.map((group,i)=>group.concat(actionKeys[i].slice(0,3)))
  arenaKeys.forEach((group,i)=>{
    const pad = document.createElement('div')
    pad.style.color = colors[i]
    group.forEach((code,d)=>{
      const button = document.createElement('button')
      button.textContent = ['←','→','↑','↓','💣','🕸️','🎯'][d]
      if (d>=4) button.title = ['Заряд','Ловушка','Огонь'][d-4]+' · '+code.slice(3)
      button.onpointerdown = event => {
        event.preventDefault()
        button.setPointerCapture(event.pointerId)
        trailPress(code)
      }
      button.onlostpointercapture = () => keys.delete(code)
      pad.append(button)
    })
    get('arrows').append(pad)
  })
  window.addEventListener('keydown',event=>{
    if (screen!=='trail' || get('breakTime').open || !arenaKeys.some(group=>group.includes(event.code))) return
    event.preventDefault()
    if (!event.repeat) trailPress(event.code)
  })
  get('guide').onclick = () => {
    if (!trail.hints) return
    trail.hints--
    trail.guide = elapsed+4
    updateGuide()
    effect('squeak')
  }
}

function trailPress(code) {
  if (screen!=='trail' || get('breakTime').open) return
  const owner = actionKeys.findIndex(group=>group.includes(code))
  if (fireKeys.includes(code)) {
    keys.add(code)
    trail.heroes[playerCount===1?0:owner].trigger = true
    return
  }
  if (owner>=0) return placeDevice(playerCount===1?0:owner,actionKeys[owner].indexOf(code))
  keys.add(code)
  const i = playerCount===1 ? 0 : controls.findIndex(group=>group.includes(code))
  trail.heroes[i].aim = trailSteps[controls.flat().indexOf(code)%4]
  trail.heroes[i].tap = code
  trail.heroes[i].next = elapsed
}

// Dig from odd cells so every destination belongs to the same connected maze.
function makeTrail(chapter,room) {
  const id = chapter*5+room
  let seed = 17381+id*7919
  function random(n) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed/4294967296*n)
  }
  const paths = new Set([18])
  const stack = [18]
  while (stack.length) {
    const at = stack.at(-1)
    const choices = trailSteps.filter(step=>{
      const to = at+2*step
      return to>=18 && to<=168 && Math.abs(to%17-at%17)<=2 && !paths.has(to)
    })
    if (!choices.length) stack.pop()
    else {
      const step = choices[random(choices.length)]
      paths.add(at+step)
      paths.add(at+step*2)
      stack.push(at+step*2)
    }
  }
  for (let i=0;i<Math.max(2,9-chapter);i++) {
    const cell = 18+random(151)
    if (cell%17>0 && cell%17<16 && trailSteps.some(d=>paths.has(cell+d) && paths.has(cell-d))) paths.add(cell)
  }
  const spots = [...paths].filter(cell=>cell%17%2 && Math.floor(cell/17)%2 && cell!==18 && cell!==32 && cell!==168)
  const take = () => spots.splice(random(spots.length),1)[0]
  const mode = trailModes[(chapter+room/2)%4]
  const extra = Math.floor(chapter/8)
  const count = {find:8+extra,carry:3+extra,order:5+extra,pairs:8+extra*2}[mode]
  const items = new Map()
  for (let i=0;i<count;i++) items.set(take(),i)
  const heroes = ready.map(()=>({at:18,next:0,left:false,cargo:false}))
  return {chapter,room,id,paths,mode,items,heroes,count,star:take(),base:take(),exit:168,
    guide:0,hints:2,first:null,second:null,hideAt:0,night:room===4 || (chapter>=12 && room===2),
    waves:new Set(Array.from({length:chapter>=4?5+extra:0},take))}
}

function updateGuide() {
  get('guide').textContent = 'Подсказки · '+trail.hints
  get('guide').disabled = !trail.hints
}

function enterTrail(chapter,room) {
  if (room%2) return enterStation(chapter,room)
  show('trail')
  ready.fill(true)
  trail = makeTrail(chapter,room)
  setupArena()
  updateGuide()
  get('arrows').lastElementChild.hidden = playerCount===1
  get('trail').style.backgroundImage = 'linear-gradient(#03243cd9,#03243cba),url(island.png)'
  effect('spring')
  trailFrame()
}

function trailTargets(hero) {
  const t = trail
  if (hero.cargo) return [t.base]
  if (!t.items.size) return [t.exit]
  if (t.mode==='order') return [t.items.keys().next().value]
  return [...t.items.keys()].filter(cell=>cell!==t.first)
}

function trailPath(hero) {
  const targets = trailTargets(hero)
  const queue = [hero.at]
  const previous = new Map([[hero.at,null]])
  for (const cell of queue) {
    if (targets.includes(cell)) {
      const route = [cell]
      while (route[0]!==hero.at) route.unshift(previous.get(route[0]))
      return route
    }
    for (const step of trailSteps) {
      const to = cell+step
      if (trail.paths.has(to) && !previous.has(to)) {
        previous.set(to,cell)
        queue.push(to)
      }
    }
  }
}

function visitTrail(hero,stopped=false) {
  const t = trail
  const cell = hero.at
  if (cell===t.star) {
    hero.score+=100
    t.star = null
    effect('spring')
  }
  if (hero.cargo && cell===t.base) {
    hero.score+=60
    hero.cargo = false
    effect('spring')
  }
  if (!t.items.has(cell) || hero.cargo) return
  if (t.mode==='order' && cell!==trailTargets(hero)[0]) return
  if (t.mode==='carry') hero.cargo = true
  if (t.mode==='pairs') {
    if (!stopped || t.second!==null || cell===t.first) return
    if (t.first===null) {
      t.first = cell
      effect('pop')
      return
    }
    if ((t.items.get(cell)>>1)!==(t.items.get(t.first)>>1)) {
      t.second = cell
      t.hideAt = elapsed+1.3
      effect('snap')
      return
    }
    t.items.delete(t.first)
    t.first = null
  }
  t.items.delete(cell)
  hero.score+=t.mode==='pairs'?120:60
  effect('pop')
}

function finishTrail() {
  const {chapter,room,id,star} = trail
  if (star===null && !journal.stars.includes(id)) journal.stars.push(id)
  journal.rooms[chapter] = room+1
  const next = chapter+1
  journal.chapter = room===4 && chapters[next] ? next : chapter
  if (trail.heroes) arenaResult(()=>continueChapter(chapter,room))
  try { localStorage.setItem(saveKey,JSON.stringify(journal)) } catch { canSave = false }
  if (!trail.heroes) continueChapter(chapter,room)
}

function continueChapter(chapter,room) {
  const next = chapter+1
  if (room<4) return enterTrail(chapter,room+1)
  if (chapters[next]) {
    result('Глава '+(next+1)+' · '+chapters[next][0],chapters[next][1],'В путь!',()=>enterTrail(next,(journal.rooms[next] || 0)%5))
  } else {
    result('Маяк зажёгся!', 'Шесть лучей пробили туман. Над башней закружились родители Пика! «Как вы нас нашли?» — «По твоему чиху!» Теперь каждую ночь маяк подмигивает друзьям. ⭐ '+journal.stars.length+'/120','В меню',()=>show('home'))
  }
}

function trailFrame() {
  const t = trail
  if (t.second!==null && elapsed>=t.hideAt) t.first = t.second = null
  const high = elapsed%4>2.3
  for (const [i,hero] of t.heroes.entries()) {
    if (!hero.hearts || elapsed<hero.next || elapsed<hero.stun) continue
    const code = hero.tap || [...keys].reverse().find(key=>controls[i].includes(key) || (playerCount===1 && controls[1].includes(key)))
    hero.tap = null
    if (!code) {
      if (t.mode==='pairs' && elapsed>=hero.next+.16) visitTrail(hero,true)
      continue
    }
    const dir = controls.flat().indexOf(code)%4
    hero.aim = trailSteps[dir]
    const to = hero.at+hero.aim
    if (!t.paths.has(to) || (high && t.waves.has(to))) continue
    hero.at = to
    collectAmber(hero)
    if (dir<2) hero.left = dir===0
    hero.next = elapsed+.19
    visitTrail(hero)
  }
  const remaining = t.items.size+t.heroes.filter(p=>p.cargo).length
  updateArena()
  if (t.heroes.every(hero=>!hero.hearts)) {
    return result('Жизни закончились', 'Глава '+(t.chapter+1)+' · Участок '+(t.room+1)+'/5', 'Повторить лабиринт',()=>enterTrail(t.chapter,t.room))
  }
  if (!remaining && t.heroes.some(p=>p.at===t.exit && p.stun<=elapsed)) return finishTrail()
  const goals = {
    find:'Соберите все '+chapters[t.chapter][2],
    carry:'Несите '+chapters[t.chapter][2]+' по одному к 🏠',
    order:'По возрастанию · Найдите '+(t.count-remaining+1),
    pairs:'Стойте на 🐚 · Найдите пары'
  }
  const goal = remaining ? goals[t.mode]+(high && t.waves.size?' · 🌊 Переждите прилив':'') :
    (playerCount===1?'Идите к флагу 🏁':'Наперегонки к флагу 🏁')
  get('goal').textContent = goal
  get('route').textContent = (t.chapter+1)+'. '+chapters[t.chapter][0]+' · '+(t.room+1)+'/5 · '+(t.count-remaining)+'/'+t.count+(t.star===null?' ⭐':'')
  drawTrail(high)
}

function drawTrail(high) {
  const ctx = get('maze').getContext('2d')
  const t = trail
  const region = Math.floor(t.chapter/4)
  const world = worlds[region]
  const x = cell=>cell%17*60+30
  const y = cell=>Math.floor(cell/17)*60+30
  function tile(cell,size,radius,color,dy=0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x(cell)-size/2,y(cell)-size/2+dy,size,size,radius)
    ctx.fill()
  }
  function icon(cell,label,size=38,dy=0) {
    ctx.font = 'bold '+size+'px "Segoe UI Emoji",sans-serif'
    ctx.fillStyle = '#08253c'
    ctx.fillText(label,x(cell),y(cell)+dy)
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  backdrop(ctx,region)
  ctx.fillStyle = '#031d34ab'
  ctx.fillRect(0,0,1020,660)
  for (let cell=0;cell<187;cell++) {
    if (t.paths.has(cell)) {
      tile(cell,61,2,'#ffecbb')
      tile(cell,55,9,'#fff6d3')
    } else {
      tile(cell,58,12,world.rock,2)
      tile(cell,56,12,world.top,-3)
      tile(cell,30,15,'#0003')
      tile(cell,29,15,world.top,-4)
      tile(cell,23,12,'#fff4',-6)
    }
  }
  drawArenaFloor(tile,icon)
  for (const cell of t.waves) icon(cell,high?'🌊':'💧',high?43:23)
  if (t.star!==null) icon(t.star,'⭐')
  if (t.mode==='carry') icon(t.base,'🏠')
  icon(t.exit,t.items.size || t.heroes.some(p=>p.cargo)?'🔒':'🏁')
  for (const [cell,index] of t.items) {
    if (t.mode==='pairs') {
      const open = cell===t.first || cell===t.second
      icon(cell,open?['🐬','🦋','🐢','🐙','🐝','🐳'][index>>1]:'🐚',38,open?-16:0)
    } else if (t.mode==='order') {
      tile(cell,56,15,'#9edbe7')
      const factor = 2+(t.id+index)%7
      const value = index+1
      const expression = index%2 ? (factor*value)+'÷'+factor : (factor+value)+'−'+factor
      icon(cell,expression,19)
    } else icon(cell,chapters[t.chapter][2])
  }
  drawArenaActors(ctx,x,y,tile,icon)
  if (t.night) {
    for (let cell=0;cell<187;cell++) {
      const distance = Math.min(...t.heroes.map(p=>Math.hypot(x(cell)-x(p.at),y(cell)-y(p.at))))
      if (distance>135) tile(cell,60,0,distance>195?'#061b32fa':'#061b3299')
    }
  }
  if (elapsed<t.guide) {
    t.heroes.forEach((hero,i)=>{
      const path = trailPath(hero)
      for (const cell of path.slice(1,-1)) {
        tile(cell,16,8,'#052540')
        tile(cell,11,6,colors[i])
      }
      const target = path.at(-1)
      ctx.strokeStyle = '#00a07f'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.arc(x(target),y(target),27,0,Math.PI*2)
      ctx.stroke()
    })
  }
  t.heroes.forEach((hero,i)=>{
    if (!hero.hearts) return
    const together = t.heroes.every(p=>p.hearts && p.at===hero.at) && t.heroes.length===2
    const px = x(hero.at)+(together?(i?14:-14):0)
    const py = y(hero.at)+21
    ctx.fillStyle = colors[i]
    ctx.strokeStyle = '#07354c'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(px,py,together?15:24,7,0,0,Math.PI*2)
    ctx.fill()
    ctx.stroke()
    if (hero.shield>elapsed) ctx.globalAlpha=.6
    sprite(ctx,2+i,px,py,together?40:65,hero.left,Math.sin(elapsed*5)*.045)
    ctx.globalAlpha=1
    ctx.fillStyle = colors[i]
    ctx.strokeStyle = '#07354c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(px+hero.aim%17*24,py-16+Math.trunc(hero.aim/17)*24,5,0,Math.PI*2)
    ctx.fill()
    ctx.stroke()
    if (hero.stun>elapsed) icon(hero.at,'💫',28,-24)
    if (hero.cargo) icon(hero.at,chapters[t.chapter][2],28,-27)
  })
}
