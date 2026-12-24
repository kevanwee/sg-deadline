const DAY = 24 * 60 * 60 * 1000
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const HOLIDAYS = {
  '2026-01-01': "New Year's Day",
  '2026-02-17': 'Chinese New Year',
  '2026-02-18': 'Chinese New Year',
  '2026-03-21': 'Hari Raya Puasa',
  '2026-04-03': 'Good Friday',
  '2026-05-01': 'Labour Day',
  '2026-05-27': 'Hari Raya Haji',
  '2026-05-31': 'Vesak Day',
  '2026-06-01': 'Vesak Day (observed)',
  '2026-08-09': 'National Day',
  '2026-08-10': 'National Day (observed)',
  '2026-11-08': 'Deepavali',
  '2026-11-09': 'Deepavali (observed)',
  '2026-12-25': 'Christmas Day'
}
const MISSING_YEAR = 'No public-holiday data for SG 2027. Add data/holidays/sg-2027.json (see scripts/refresh_holidays.py).'

const ruleField = document.getElementById('rule')
const servedField = document.getElementById('served')
const grid = document.getElementById('days')
const stamp = document.getElementById('stamp')
const why = document.getElementById('why')
const traceBox = document.getElementById('trace')

const parse = iso => new Date(`${iso}T00:00:00Z`)
const format = date => date.toISOString().slice(0, 10)
const addDays = (date, count) => new Date(date.getTime() + count * DAY)
const weekday = date => WEEKDAYS[date.getUTCDay()]
const stamped = date => `${format(date)} (${weekday(date).slice(0, 3)})`
const spoken = date => `${weekday(date)} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`
const isWeekend = date => [0, 6].includes(date.getUTCDay())

const drawDays = (served, counted, deadline) => {
  grid.replaceChildren()
  const mondayFirst = (served.getUTCDay() + 6) % 7
  const total = Math.round((deadline - served) / DAY)
  const addBlanks = count => {
    for (let blank = 0; blank < count; blank += 1) grid.append(document.createElement('span'))
  }
  addBlanks(mondayFirst)
  for (let number = 0; number <= total; number += 1) {
    const date = addDays(served, number)
    const cell = document.createElement('span')
    const holiday = HOLIDAYS[format(date)]
    const count = document.createElement('b')
    count.textContent = number === 0 ? 'served' : number <= counted ? number : '\u2192'
    cell.append(count, `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()].slice(0, 3)}`)
    if (holiday) {
      const name = document.createElement('small')
      name.textContent = holiday
      cell.append(name)
    }
    if (number === 0) cell.className = 'start'
    if (number > 0 && (isWeekend(date) || holiday)) cell.className = 'off'
    if (number === total) cell.className = 'end'
    grid.append(cell)
  }
  addBlanks((7 - grid.childElementCount % 7) % 7)
}

const refuse = () => {
  stamp.textContent = 'No date'
  why.textContent = 'The count reaches 2027. With only the bundled holiday lists, the tool stops. When it is online, it tries to download the missing year first.'
  traceBox.textContent = `error: ${MISSING_YEAR}`
  grid.replaceChildren()
}

const draw = () => {
  if (!servedField.value || !servedField.checkValidity()) return
  const rule = RECORDED_RULES[ruleField.value]
  const served = parse(servedField.value)
  const rolled = rule.daysRolledByTriggerDate[Math.round((served - parse('2026-01-01')) / DAY)]
  if (rolled === undefined) return refuse()
  const counted = addDays(served, rule.days)
  const deadline = addDays(counted, Number(rolled))
  const reason = RECORDED_ROLLS[format(counted)]
  const step = reason
    ? `${stamped(counted)} ${reason}: rolled forward to next working day ${stamped(deadline)}`
    : `${stamped(counted)} is a working day; no roll needed`
  stamp.textContent = `${weekday(deadline).slice(0, 3)} ${deadline.getUTCDate()} ${MONTHS[deadline.getUTCMonth()].slice(0, 3)} 2026`
  const holiday = HOLIDAYS[format(counted)]
  const isHolidayWeekend = holiday && isWeekend(counted)
  const cause = isHolidayWeekend ? `, which is also ${holiday}` : holiday ? `, a public holiday (${holiday})` : ''
  why.textContent = reason
    ? `The ${rule.period} end on ${spoken(counted)}${cause}. The next working day is ${spoken(deadline)}.`
    : `The ${rule.period} end on ${spoken(counted)}, a working day.`
  traceBox.textContent = `rule sg.roc2021.${ruleField.value}: ${rule.description}
source: Rules of Court 2021, ${rule.provision}
trigger date: ${stamped(served)}
period: ${rule.period}, direction: after
calendar-day count: ${stamped(served)} + ${rule.days} days = ${stamped(counted)}
${step}
DEADLINE: ${stamped(deadline)}
holiday data SG 2026: UNVERIFIED, source=Ministry of Manpower gazetted public holidays 2026 (via data.gov.sg), retrieved=2026-09-12`
  drawDays(served, rule.days, deadline)
}

ruleField.addEventListener('change', draw)
servedField.addEventListener('input', draw)
for (const button of document.querySelectorAll('.presets button')) {
  button.addEventListener('click', () => {
    ruleField.value = 'defence'
    servedField.value = button.dataset.served
    draw()
  })
}

for (const button of document.querySelectorAll('.copy')) {
  button.addEventListener('click', async () => {
    const code = document.getElementById(button.dataset.copy)
    try {
      await navigator.clipboard.writeText(code.textContent)
      button.textContent = 'Copied'
    } catch {
      getSelection().selectAllChildren(code)
      button.textContent = 'Selected'
    }
    setTimeout(() => { button.textContent = 'Copy' }, 2000)
  })
}

ruleField.disabled = false
servedField.disabled = false
for (const control of document.querySelectorAll('.presets, .copy, .key')) control.hidden = false
draw()
