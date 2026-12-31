function enterStation(chapter,room) {
  show('station')
  const id = chapter*5+room
  trail = {chapter,room,id,star:true}
  let seed = 937+id*7151
  function random(n) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed/4294967296*n)
  }
  const board = get('board')
  const tools = get('tools')
  const practice = get('practice')
  practice.checked = Boolean(journal.practice)
  let refresh = ()=>{}
  practice.onchange = () => {
    journal.practice = practice.checked
    try { localStorage.setItem(saveKey,JSON.stringify(journal)) } catch { canSave = false }
    refresh()
  }
  board.replaceChildren()
  tools.replaceChildren()
  board.className = ''
  board.style.removeProperty('--side')
  const stage = Math.floor(chapter/3)
  const puzzles = [lamps,pipes,ice,radio,towers,mosaic]
  const index = (chapter%3*2+(room===3?1:0)+stage)%6
  function title(name,rules) {
    get('stationTitle').textContent = (chapter+1)+' · '+name+' · '+(room+1)+'/5'
    get('instructions').textContent = rules
  }
  function status(text,bonus='') {
    refresh = () => {
      get('readout').textContent = practice.checked ? text : text+bonus
    }
    refresh()
  }
  function button(parent,text,action) {
    const node = document.createElement('button')
    node.textContent = text
    node.onclick = action
    parent.append(node)
    return node
  }
  function grid(n,action) {
    board.style.setProperty('--side',n)
    return Array.from({length:n*n},(_,i)=>button(board,'',()=>action(i)))
  }
  function won(star) {
    if (star) trail.star = null
    effect('spring')
    finishTrail()
  }
  puzzles[index]()
  button(tools,'Сначала',()=>enterStation(chapter,room))

  function lamps() {
    title('Огни причала','Зажгите все лампы. Нажатие переключает саму лампу и соседей сверху, снизу, слева и справа.')
    const n = stage<3?3:4
    const lights = Array(n*n).fill(true)
    const cells = grid(n,press)
    const moves = []
    function toggle(i) {
      lights.forEach((on,j)=>{
        if (Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))<=1) lights[j] = !on
      })
    }
    const scramble = new Set()
    while (scramble.size<stage+3) scramble.add(random(n*n))
    scramble.forEach(toggle)
    if (lights.every(Boolean)) toggle(0)
    const limit = scramble.size+2
    function paint() {
      cells.forEach((cell,i)=>{
        cell.classList.toggle('lit',lights[i])
        cell.textContent = lights[i]?'☀':'○'
      })
      const left = limit-moves.length
      get('readout').textContent = practice.checked ? 'Ходы · '+moves.length+' · ∞' :
        left<=0 ? 'Лимит исчерпан. Включите тренировку или отмените ходы.' :
        'Осталось ходов — '+left+' · ⭐ за '+scramble.size+' или меньше'
    }
    function press(i) {
      if (!practice.checked && moves.length>=limit) return
      moves.push(i)
      toggle(i)
      paint()
      if (lights.every(Boolean)) won(moves.length<=scramble.size)
    }
    refresh = paint
    button(tools,'Отменить ход',()=>{
      if (moves.length) toggle(moves.pop())
      paint()
    })
    paint()
  }

  function pipes() {
    title('Вода для турбины','Поворачивайте трубы по часовой стрелке. Вода идёт из верхнего левого угла. Подключите все секции.')
    const n = 4+Math.floor(stage/3)
    const dirs = [-n,1,n,-1]
    const pipes = Array(n*n).fill(0)
    const seen = new Set([0])
    const stack = [0]
    while (stack.length) {
      const i = stack.at(-1)
      const choices = [0,1,2,3].filter(d=>{
        const j = i+dirs[d]
        return j>=0 && j<n*n && Math.abs(i%n-j%n)<=1 && !seen.has(j)
      })
      if (!choices.length) stack.pop()
      else {
        const d = choices[random(choices.length)]
        const j = i+dirs[d]
        pipes[i] |= 1<<d
        pipes[j] |= 1<<((d+2)%4)
        seen.add(j)
        stack.push(j)
      }
    }
    function turn(i) {
      pipes[i] = ((pipes[i]<<1)&15) | (pipes[i]>>3)
    }
    pipes.forEach((_,i)=>{
      for (let k=random(4);k>0;k--) turn(i)
    })
    let moves = 0
    const cells = grid(n,i=>{
      moves++
      turn(i)
      paint()
    })
    board.className = 'tubes'
    function paint() {
      const wet = new Set([0])
      for (const i of wet) {
        dirs.forEach((delta,d)=>{
          const j = i+delta
          if (Math.abs(i%n-j%n)>1) return
          if ((pipes[i] & (1<<d)) && (pipes[j] & (1<<((d+2)%4)))) wet.add(j)
        })
      }
      cells.forEach((cell,i)=>{
        cell.replaceChildren()
        const ends = []
        dirs.forEach((_,d)=>{
          if (!(pipes[i] & (1<<d))) return
          const arm = document.createElement('span')
          arm.style.transform = 'rotate('+d*90+'deg)'
          cell.append(arm)
          ends.push(['вверх','вправо','вниз','влево'][d])
        })
        cell.setAttribute('aria-label',ends.join(', '))
        cell.classList.toggle('wet',wet.has(i))
      })
      status('Вода · '+wet.size+'/'+cells.length+' · Повороты '+moves,' · ⭐ до '+2*n*n)
      if (wet.size===cells.length) won(moves<=2*n*n)
    }
    paint()
  }

  function ice() {
    title('Ледовая бухта','Доведите Пика до флага. Он скользит до упора, поэтому на флаге нужно остановиться. Выберите направление стрелкой.')
    const n = 7+Math.floor(stage/4)
    let rocks,goal,minimum
    function slide(at,step) {
      while (true) {
        const next = at+step
        if (next<0 || next>=n*n || Math.abs(next%n-at%n)>1 || rocks.has(next)) return at
        at = next
      }
    }
    const dirs = [-1,1,-n,n]
    // Choose the farthest reachable stop by number of slides.
    do {
      rocks = new Set()
      while (rocks.size<n+4) rocks.add(1+random(n*n-1))
      const distance = new Map([[0,0]])
      for (const [at,cost] of distance) {
        for (const step of dirs) {
          const next = slide(at,step)
          if (!distance.has(next)) distance.set(next,cost+1)
        }
      }
      const farthest = [...distance].at(-1)
      goal = farthest[0]
      minimum = farthest[1]
    } while (minimum<5+stage)
    const path = [0]
    const cells = grid(n,()=>{})
    cells.forEach(cell=>cell.disabled=true)
    board.className = 'ice'
    function paint() {
      cells.forEach((cell,i)=>{
        cell.textContent = rocks.has(i)?'🪨':i===path.at(-1)?'🐧':i===goal?'🏁':''
      })
      status('Ходы · '+(path.length-1),' · ⭐ за '+minimum)
    }
    dirs.forEach((step,i)=>button(tools,['←','→','↑','↓'][i],()=>{
      const next = slide(path.at(-1),step)
      if (next!==path.at(-1)) path.push(next)
      if (next===goal) return won(path.length-1===minimum)
      paint()
    }))
    button(tools,'Назад',()=>{
      if (path.length>1) path.pop()
      paint()
    })
    paint()
  }

  function radio() {
    const length = stage<3?3:4
    const digits = '12345678'.slice(0,5+Math.floor(stage/2))
    const pool = [...digits]
    let secret = ''
    while (secret.length<length) secret+=pool.splice(random(pool.length),1)[0]
    title('Радиокод','Угадайте '+length+' разные цифры. ● — на своём месте, ○ — есть в коде, но в другом месте. Числа рядом со знаками показывают количество совпадений.')
    board.className = 'log'
    let guess = ''
    function paint() {
      status(guess.padEnd(length,'_').split('').join('  '),'  ·  ⭐ за 7 попыток')
    }
    for (const digit of digits) button(tools,digit,()=>{
      if (guess.length<length && !guess.includes(digit)) guess+=digit
      paint()
    })
    button(tools,'⌫',()=>{
      guess = guess.slice(0,-1)
      paint()
    })
    button(tools,'Проверить',()=>{
      if (guess.length!==length) return status('Введите весь код без повторений')
      if (guess===secret) return won(board.childElementCount<7)
      const exact = [...guess].filter((digit,i)=>secret[i]===digit).length
      const present = [...guess].filter(digit=>secret.includes(digit)).length
      const line = document.createElement('div')
      line.textContent = guess+'   ● '+exact+'   ○ '+(present-exact)
      board.append(line)
      board.scrollTop = board.scrollHeight
      guess = ''
      paint()
    })
    paint()
  }

  function towers() {
    const n = 3+Math.floor(stage/3)
    const stacks = [Array.from({length:n},(_,i)=>n-i),[],[]]
    const target = stage%2?1:2
    title('Грузовой причал','Перенесите весь груз на причал с флагом. Выберите откуда и куда. Можно брать только верхний ящик и ставить его на больший или на пустой причал.')
    board.className = 'docks'
    let from = null
    let moves = 0
    const docks = stacks.map((_,i)=>button(board,'',()=>move(i)))
    function paint() {
      docks.forEach((dock,i)=>{
        dock.classList.toggle('lit',i===from)
        dock.textContent = i===target?'🏁':String(i+1)
        for (const size of stacks[i]) {
          const box = document.createElement('span')
          box.style.width = (28+size*13)+'%'
          box.textContent = size
          dock.append(box)
        }
      })
      status('Ходы · '+moves,' · ⭐ за '+(2**n-1))
    }
    function move(i) {
      if (from===null) {
        if (stacks[i].length) from = i
      } else {
        if (stacks[i].at(-1)<stacks[from].at(-1)) return status('Снизу должен быть ящик побольше')
        if (from!==i) {
          stacks[i].push(stacks[from].pop())
          moves++
        }
        from = null
      }
      if (stacks[target].length===n) return won(moves===2**n-1)
      paint()
    }
    paint()
  }

  function mosaic() {
    title('Карты капитана','Восстановите рисунок. Числа задают длины групп закрашенных клеток по порядку. Между группами нужен пробел. Нажимайте для смены метки — заливка, крестик, пусто.')
    const patterns = [
      [4,14,31,14,4],[17,27,31,14,4],[4,14,21,4,12],[12,30,63,12,12,30],
      [33,51,63,30,12,12],[12,30,45,63,18,33],[8,28,62,127,28,28,62],[34,119,127,127,62,28,8]
    ]
    const rows = patterns[stage]
    const n = rows.length
    const marks = Array(n*n).fill(0)
    function runs(bits) {
      return bits.toString(2).split(/0+/).filter(Boolean).map(run=>run.length).join(' ') || '0'
    }
    function column(data,c) {
      return data.reduce((bits,row)=>bits*2+((row>>(n-1-c))&1),0)
    }
    const cols = rows.map((_,i)=>runs(column(rows,i)))
    board.className = 'mosaic'
    board.style.setProperty('--side',n+1)
    let attempts = 0
    for (let r=-1;r<n;r++) {
      for (let c=-1;c<n;c++) {
        if (r<0 || c<0) {
          const clue = document.createElement('span')
          clue.textContent = c<0 ? (r<0?'':runs(rows[r])) : cols[c].replaceAll(' ','\n')
          board.append(clue)
        } else {
          const i = r*n+c
          const cell = button(board,'',()=>{
            marks[i] = (marks[i]+1)%3
            cell.classList.toggle('lit',marks[i]===1)
            cell.textContent = marks[i]===2?'×':''
          })
        }
      }
    }
    status('Проверяйте рисунок',' · ⭐ за решение с первой проверки')
    button(tools,'Проверить',()=>{
      const data = rows.map((_,r)=>marks.slice(r*n,r*n+n).reduce((bits,m)=>bits*2+Number(m===1),0))
      if (data.every((row,i)=>runs(row)===runs(rows[i]) && runs(column(data,i))===cols[i])) return won(!attempts)
      attempts++
      status('Группы пока не совпадают. Сверьте строки и столбцы.')
    })
  }
}
