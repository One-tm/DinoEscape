const actionKeys = [['KeyF','KeyG','KeyH','KeyR'],['KeyJ','KeyK','KeyL','KeyI']]
const actionLabels = ['Огонь','Строить','Бросить кубик','Разобрать']
let guns, bricks, bandits, shots, sparks, nextRaid

function resetCombat() {
  guns = [340,470]
  bricks = []
  for (let x=960;x<width-100;x+=600) {
    bricks.push({x,y:ground-50,color:'#ff4535'})
    if (x%1200===360) bricks.push({x,y:ground-100,color:'#52bc5e'})
  }
  shots = []
  bandits = []
  sparks = []
  nextRaid = 1
  runners.forEach((p,i)=>Object.assign(p,{
    id:i,actions:new Set(),score:0,stock:8,guns:0,fireAt:0,rapid:0,notice:'',until:0
  }))
}

function notifyRunner(p,text) {
  p.notice = text
  p.until = elapsed+1.6
}

function award(p,points) {
  p.score += points
  if (p.score%250>=points) return
  p.immune = elapsed+12
  p.stock += 5
  const turbo = p.score%500<points
  if (turbo) p.rapid = elapsed+20
  notifyRunner(p,turbo?'Турбо + щит!':'Щит + 5 кубиков!')
  effect('spring')
}

function standings() {
  const scores = runners.map(p=>names[p.id]+' — '+p.score).join(' · ')
  if (playerCount===1) return scores+' очк.'
  const difference = runners[0].score-runners[1].score
  return scores+' · '+(difference===0?'Ничья!':'Победил '+names[difference>0?0:1]+'!')
}

function hurt(p) {
  if (p.immune>elapsed) return
  lives = Math.max(0,lives-1)
  p.immune = elapsed+4
  p.vy = -440
  effect('hit')
}

function burst(x,y,color) {
  for (let i=0;i<9;i++) {
    sparks.push({x,y,color,vx:180*Math.cos(i*2.4),vy:180*Math.sin(i*2.4)-95,end:elapsed+.45})
  }
}

function removeBrick(b) {
  bricks.splice(bricks.indexOf(b),1)
  for (const other of bricks) {
    if (other.x===b.x && other.y<b.y) other.y += 50
  }
  burst(b.x,b.y+25,b.color)
  effect('snap')
}

function useBlocks(p,dir) {
  if (p.actions.has(3)) {
    const nearby = bricks.filter(b=>Math.abs(p.x-b.x)<=125 && (b.x-p.x)*dir>=0 && Math.abs(p.y-b.y)<=110)
    const b = nearby.sort((a,b)=>a.y-b.y)[0]
    if (b) {
      removeBrick(b)
      p.stock++
    } else notifyRunner(p,'Подойди к кубику')
  }
  if (p.actions.has(1) && p.stock) {
    const x = Math.round((p.x+85*dir-10)/50)*50+10
    const y = ground-50*(1+bricks.filter(b=>b.x===x).length)
    if (x<25 || x>width-25 || y<120 || y<p.y-125 ||
        runners.some(r=>Math.abs(x-r.x)<52 && r.y>y)) {
      notifyRunner(p,'Здесь тесно!')
    } else {
      bricks.push({x,y,color:colors[p.id]})
      p.stock--
      effect('snap')
    }
  }
  if (p.actions.has(2) && p.stock) {
    shots.push({owner:p,x:p.x,y:p.y-40,vx:dir*585,vy:-265,block:true})
    p.stock--
    effect('jump')
  }
}

function playerActions(p) {
  const dir = p.left?-1:1
  const pickup = guns.findIndex(x=>Math.abs(p.x-x)<55 && p.y>ground-95)
  const capacity = playerCount===1 ? 2 : 1
  if (pickup>=0 && p.guns<capacity) {
    guns.splice(pickup,1)
    p.guns++
    notifyRunner(p,p.guns===2?'Двойная пушка!':'Пушка! Удерживай огонь')
    effect('pop')
  }
  useBlocks(p,dir)
  const fire = p.actions.has(0) || pads[p.id].has(3) || keys.has(actionKeys[p.id][0])
  if (fire && elapsed>=p.fireAt) {
    p.fireAt = elapsed+(p.rapid>elapsed ? .12 : .32)
    if (!p.guns) notifyRunner(p,'Пушка у старта!')
    else {
      const target = bandits.find(b=>(b.x-p.x)*dir>0 && Math.abs(b.x-p.x)<730)
      const slope = target ? (ground-50-(p.y-36))/Math.max(90,Math.abs(target.x-p.x)) : 0
      for (let n=0;n<p.guns;n++) {
        shots.push({owner:p,x:p.x+dir*44,y:p.y-36-16*n,vx:dir*800,vy:800*slope})
      }
      effect('blast')
    }
  }
  p.actions.clear()
}

function raid() {
  nextRaid = elapsed+Math.max(5,10-worldIndex*.65-elapsed/120)
  for (const target of runners) {
    if (bandits.some(b=>b.target===target)) continue
    const side = target.x<550 ? 1 : target.x>width-550 ? -1 : target.left?1:-1
    const jeep = Math.floor(elapsed/15)%2===0
    bandits.push({x:target.x+side*510,target,jeep,hp:jeep?3:2,fireAt:elapsed+2})
  }
}

function chaseBandit(b,dt) {
  const dx = b.target.x-b.x
  const dir = Math.sign(dx)
  const cover = bricks.some(c=>Math.abs(c.x-b.x)<63 && (c.x-b.x)*dir>0)
  if (Math.abs(dx)>55 && !cover) b.x += dir*(b.jeep?210:145)*dt
  if (Math.abs(dx)<64 && b.target.y>ground-74) hurt(b.target)
  if (elapsed>=b.fireAt && Math.abs(dx)<660) {
    b.fireAt = elapsed+3.4-worldIndex*.2
    const speed = 240+worldIndex*15
    shots.push({x:b.x,y:ground-37,vx:dir*speed,vy:(b.target.y-ground)*speed/Math.max(100,Math.abs(dx)),expires:elapsed+4})
    effect('squeak')
  }
}

function flyShot(s,dt) {
  s.x += s.vx*dt
  if (s.block) s.vy += 670*dt
  s.y += s.vy*dt
  if (s.x<0 || s.x>width || s.y>ground || s.y<0 || elapsed>=s.expires) return false
  const cover = bricks.find(b=>Math.abs(b.x-s.x)<29 && s.y>=b.y && s.y<b.y+50)
  if (cover) {
    removeBrick(cover)
    return false
  }
  if (!s.owner) {
    const hit = runners.find(p=>Math.abs(p.x-s.x)<40 && Math.abs(p.y-32-s.y)<35)
    if (hit) hurt(hit)
    return !hit
  }
  const enemy = bandits.find(b=>Math.abs(s.x-b.x)<53 && s.y>ground-107)
  if (!enemy) return true
  burst(s.x,s.y,'#ffb81c')
  enemy.hp -= s.block?3:1
  if (enemy.hp<=0) {
    bandits.splice(bandits.indexOf(enemy),1)
    award(s.owner,s.block?150:100)
    s.owner.stock += 2
    effect('hit')
  }
  return false
}

function updateCombat(dt) {
  if (elapsed>=nextRaid) raid()
  runners.forEach(playerActions)
  bandits.forEach(b=>chaseBandit(b,dt))
  shots = shots.filter(s=>flyShot(s,dt))
  sparks = sparks.filter(s=>s.end>elapsed)
  for (const s of sparks) {
    s.x += s.vx*dt
    s.vy += 830*dt
    s.y += s.vy*dt
  }
}

function brick(ctx,x,y,color) {
  ctx.fillStyle = '#202038'
  ctx.fillRect(x-25,y,50,50)
  ctx.fillStyle = color
  ctx.fillRect(x-23,y+2,46,45)
  ctx.fillRect(x-13,y-6,26,10)
  ctx.fillStyle = '#ffffff88'
  ctx.fillRect(x-21,y+4,42,5)
  ctx.fillRect(x-13,y-6,26,3)
  ctx.fillStyle = '#0003'
  ctx.fillRect(x-23,y+38,46,9)
}

function cannon(ctx,x,y,dir,color) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(dir,1)
  ctx.fillStyle = '#18223a'
  ctx.fillRect(-21,-14,57,28)
  ctx.fillRect(-14,12,13,16)
  ctx.fillStyle = color
  ctx.fillRect(-18,-10,34,19)
  ctx.fillRect(26,-16,11,32)
  ctx.fillStyle = 'white'
  ctx.fillRect(-13,-7,26,4)
  ctx.restore()
}

function drawCombat(ctx,camera) {
  for (const b of bricks) {
    if (Math.abs(b.x-camera-480)<510) brick(ctx,b.x,b.y,b.color)
  }
  for (const x of guns) {
    const y = ground-52+6*Math.sin(elapsed*5)
    ctx.fillStyle = '#fff493'
    ctx.beginPath()
    ctx.arc(x,y,42,0,Math.PI*2)
    ctx.fill()
    cannon(ctx,x,y,1,'#ff713b')
  }
  for (const b of bandits) {
    ctx.save()
    ctx.translate(b.x,ground-(b.jeep?45:0))
    ctx.scale(b.target.x<b.x?-1:1,1)
    ctx.fillStyle = '#21223a'
    for (const dir of [-1,1]) ctx.fillRect(dir*12-9,-27,18,24+dir*Math.sin(elapsed*16)*5)
    ctx.fillRect(-23,-58,46,37)
    ctx.fillStyle = '#f9f4e3'
    ctx.fillRect(-23,-49,46,7)
    ctx.fillRect(-23,-34,46,7)
    ctx.fillStyle = '#ffb574'
    ctx.fillRect(-23,-95,51,39)
    ctx.fillStyle = '#d32430'
    ctx.fillRect(-28,-106,59,19)
    ctx.fillStyle = '#111629'
    ctx.fillRect(-23,-85,52,19)
    ctx.fillStyle = 'white'
    ctx.fillRect(-8,-81,11,9)
    ctx.fillRect(13,-81,11,9)
    ctx.fillStyle = '#ff4141'
    ctx.fillRect(-24,-121,16*b.hp,7)
    if (b.jeep) sprite(ctx,0,0,45,158)
    ctx.restore()
  }
  for (const s of shots) {
    if (s.block) brick(ctx,s.x,s.y-25,colors[s.owner.id])
    else {
      ctx.fillStyle = s.owner?colors[s.owner.id]:'#ff3232'
      ctx.strokeStyle = '#321c31'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(s.x,s.y,11,0,Math.PI*2)
      ctx.fill()
      ctx.stroke()
    }
  }
  for (const s of sparks) {
    ctx.fillStyle = s.color
    ctx.fillRect(s.x,s.y,10,10)
  }
}

function drawGear(ctx,p) {
  const dir = p.left?-1:1
  for (let n=0;n<p.guns;n++) cannon(ctx,p.x+dir*45,p.y-36-n*18,dir,colors[p.id])
  if (p.immune>elapsed) {
    ctx.strokeStyle = colors[p.id]
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(p.x,p.y-35,79,0,Math.PI*2)
    ctx.stroke()
  }
}

function drawScore(ctx,p) {
  ctx.fillStyle = colors[p.id]
  ctx.font = 'bold 26px Trebuchet MS,sans-serif'
  ctx.fillText('★ '+p.score+'   🧱 '+p.stock,16,62)
  const status = []
  if (p.immune>elapsed) status.push('Щит '+Math.ceil(p.immune-elapsed))
  if (p.rapid>elapsed) status.push('Турбо '+Math.ceil(p.rapid-elapsed))
  if (!p.guns) status.push('Найди пушку у старта')
  ctx.fillStyle = '#fff4af'
  ctx.fillText(p.until>elapsed?p.notice:status.join(' · '),290,62,450)
  ctx.fillStyle = 'white'
  ctx.fillText('Бонус '+(Math.floor(p.score/250)+1)*250,765,62,180)
}
