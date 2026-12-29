import type { Cert, City, Contract, Status, Trade } from './catalog.ts'
import { hashPassword } from './crypto.ts'
import { transaction, type Db } from './db.ts'

/** Invented people and companies, so every screen has something real to show. */
export const DEMO = { worker: 'yassine@example.com', company: 'claire@example.com', password: 'maallem-demo' }

const COMPANIES: [email: string, person: string, company: string, city: City, size: string, about: string][] = [
  ['claire@example.com', 'Claire Fontaine', 'Rivoire Structures', 'Lyon', '51-250', 'We build the concrete and steel frames of schools, clinics and housing around Lyon. Teams of eight, one foreman, and the same crew from the first slab to the roof.'],
  ['tom@example.com', 'Tom De Wilde', 'De Wilde Bouw', 'Ghent', '11-50', 'A family builder in Flanders. We renovate old town houses and brick warehouses.'],
  ['sanne@example.com', 'Sanne Vos', 'Vos Installatie', 'Rotterdam', '51-250', 'Electrical, heating and water systems for new homes and offices in the port area.'],
  ['jonas@example.com', 'Jonas Reuter', 'Reuter Hochbau', 'Cologne', '250+', 'Towers and offices along the Rhine. We have our own cranes and our own training yard.'],
  ['amelie@example.com', 'Amélie Garnier', 'Garnier Toitures', 'Nantes', '1-10', 'Slate, zinc and timber roofs. Small team, careful work.'],
  ['luc@example.com', 'Luc Weber', 'Weber Façades', 'Luxembourg', '11-50', 'Painting, insulation and finishing for public buildings.']
]

interface SampleJob { by: number; title: string; trade: Trade; city: City; contract: Contract; pay: [number, number]; inDays: number; places: number; years: number; housing?: true; transport?: true; certs: Cert[]; ago: number; text: string }
const JOBS: SampleJob[] = [
  { by: 0, title: 'Formwork carpenter, school extension', trade: 'formwork', city: 'Lyon', contract: 'project', pay: [17, 20.5], inDays: 21, places: 4, years: 2, transport: true, certs: ['safety', 'height'], ago: 1, text: 'You set wall and slab formwork for a three-storey school extension in the 8th district.\n\nThe panels are Peri and Doka. You work in a pair, read simple drawings, and strip and clean the panels for the next pour. The crane is on site all day.\n\nMonday to Thursday 7:30 to 17:00, Friday until 12:00. A van leaves from Part-Dieu every morning.' },
  { by: 0, title: 'Mason for exposed blockwork', trade: 'mason', city: 'Grenoble', contract: 'permanent', pay: [16.5, 19], inDays: 35, places: 2, years: 3, housing: true, certs: ['safety'], ago: 3, text: 'We are looking for a mason who cares about clean joints. The blockwork stays visible in the finished gym, so every course counts.\n\nYou also build lintels and set door frames. A labourer brings your blocks and mortar.\n\nWe rent two rooms near the site and pay half of the cost.' },
  { by: 0, title: 'Site foreman, housing block of 42 flats', trade: 'foreman', city: 'Lyon', contract: 'permanent', pay: [24, 29], inDays: 50, places: 1, years: 8, certs: ['safety', 'firstaid', 'licence'], ago: 6, text: 'You lead a team of eight on the frame of a six-storey housing block.\n\nYou plan the week, order concrete, check the reinforcement before each pour, and run the ten-minute safety talk every Monday. You report to one project manager.\n\nA company car is included.' },
  { by: 0, title: 'Steel fixer, clinic foundations', trade: 'rebar', city: 'Marseille', contract: 'temporary', pay: [16, 18.5], inDays: 10, places: 5, years: 1, housing: true, transport: true, certs: ['safety'], ago: 0, text: 'Four months of foundation work for a new clinic. You cut, bend and tie reinforcement from bending lists.\n\nMost cages arrive pre-made. You place them, tie the splices and set the spacers.\n\nShared flat paid by us, two people per flat.' },
  { by: 1, title: 'Bricklayer, warehouse renovation', trade: 'mason', city: 'Ghent', contract: 'permanent', pay: [18, 21.5], inDays: 28, places: 2, years: 4, certs: ['safety', 'scaffold'], ago: 2, text: 'We are turning an 1890 textile warehouse into workshops. You repair the old brickwork, rebuild arches and repoint with lime mortar.\n\nExperience with lime is welcome, and we will teach you if you have not used it before.' },
  { by: 1, title: 'Joiner for sash windows and doors', trade: 'carpenter', city: 'Ghent', contract: 'permanent', pay: [18.5, 22], inDays: 42, places: 1, years: 3, certs: ['safety', 'licence'], ago: 8, text: 'You fit new oak windows in listed houses and repair the original doors. Half of the week is in our workshop, half on site.\n\nYou drive one of our vans, so you need a licence.' },
  { by: 1, title: 'Labourer, no experience needed', trade: 'labourer', city: 'Brussels', contract: 'temporary', pay: [15.5, 16.5], inDays: 7, places: 6, years: 0, transport: true, certs: [], ago: 0, text: 'Six months on a renovation site next to the canal. You clear rooms, carry material, mix mortar and help the masons.\n\nThis is a good first job in construction. We pay for the safety course in your first week and give you boots, helmet and gloves.' },
  { by: 1, title: 'Tiler, 60 bathrooms', trade: 'tiler', city: 'Antwerp', contract: 'project', pay: [19, 23], inDays: 30, places: 3, years: 3, certs: ['safety'], ago: 5, text: 'Sixty identical bathrooms in a student building. Large wall tiles, a walk-in shower with a drain, and a tiled skirting.\n\nThe substrate is ready and the material is on each floor. You work floor by floor with one partner.' },
  { by: 2, title: 'Electrician, new homes', trade: 'electrician', city: 'Rotterdam', contract: 'permanent', pay: [20, 25], inDays: 25, places: 4, years: 2, housing: true, certs: ['safety', 'electrical'], ago: 1, text: 'You wire new terraced houses from the meter cupboard to the last socket. One house takes a pair about four days.\n\nYou pull cable, fit boards and test your own work. The team speaks Dutch, English and Turkish.\n\nWe help you find a room and pay the first month.' },
  { by: 2, title: 'Plumber, heat pumps and floor heating', trade: 'plumber', city: 'The Hague', contract: 'permanent', pay: [20.5, 25.5], inDays: 32, places: 3, years: 3, certs: ['safety', 'licence'], ago: 4, text: 'You install heat pumps, floor heating and hot-water tanks in renovated flats.\n\nThe manufacturer trains you on the pumps for three days before you start. You get a van with a full set of tools.' },
  { by: 2, title: 'Electrician for an office tower', trade: 'electrician', city: 'Amsterdam', contract: 'project', pay: [22, 27], inDays: 60, places: 6, years: 5, certs: ['safety', 'electrical', 'height'], ago: 9, text: 'Eleven floors of offices near the station. You fit cable trays, floor boxes and emergency lighting from drawings.\n\nThe work is planned for fourteen months. Evening shifts happen twice a month and are paid at 135 percent.' },
  { by: 2, title: 'Plumber, ship terminal', trade: 'plumber', city: 'Rotterdam', contract: 'temporary', pay: [21, 24], inDays: 14, places: 2, years: 4, transport: true, certs: ['safety', 'welding'], ago: 2, text: 'Three months of pipework in a passenger terminal. Steel and copper up to 80 mm, some welding, pressure tests at the end of each zone.' },
  { by: 3, title: 'Tower crane operator', trade: 'crane', city: 'Cologne', contract: 'permanent', pay: [23, 28], inDays: 40, places: 2, years: 3, housing: true, certs: ['safety', 'crane', 'height'], ago: 3, text: 'You operate a Liebherr 280 EC-H on a 17-storey office site beside the Rhine.\n\nYou work with two trained signallers and a radio in English or German. The cabin has a lift and heating.\n\nTwo operators share each day, so nobody sits up there for more than five hours.' },
  { by: 3, title: 'Steel erector, office tower', trade: 'steel', city: 'Frankfurt', contract: 'project', pay: [21, 26], inDays: 45, places: 5, years: 3, housing: true, certs: ['safety', 'height', 'welding'], ago: 7, text: 'You bolt and weld the steel frame of a 24-storey tower, two floors every three weeks.\n\nThe bolting plan is clear and an inspector checks each floor. You always work clipped on, from lifting platforms.' },
  { by: 3, title: 'Excavator operator, basement dig', trade: 'digger', city: 'Berlin', contract: 'temporary', pay: [19.5, 23], inDays: 12, places: 2, years: 2, certs: ['safety', 'digger'], ago: 1, text: 'You dig a two-level basement with a 24-tonne Cat, then backfill and level the yard. The machine has GPS control and we show you how to use it.' },
  { by: 3, title: 'Formwork carpenter, climbing core', trade: 'formwork', city: 'Cologne', contract: 'permanent', pay: [20, 24.5], inDays: 38, places: 6, years: 3, housing: true, transport: true, certs: ['safety', 'height'], ago: 0, text: 'You work on the climbing formwork of the lift core. One lift every four days.\n\nYou set, align and strip, and you help with the embeds. We train you for a week in our own yard before you go up.\n\nFurnished single rooms, 280 euros a month.' },
  { by: 3, title: 'Labourer for concrete team', trade: 'labourer', city: 'Munich', contract: 'project', pay: [16.5, 18], inDays: 20, places: 8, years: 0, housing: true, certs: ['safety'], ago: 4, text: 'You help on concrete days: place the hose, spread, vibrate and level. On other days you clean panels and keep the site tidy.\n\nPeople who learn quickly move up to the formwork team.' },
  { by: 4, title: 'Slate roofer', trade: 'roofer', city: 'Nantes', contract: 'permanent', pay: [18, 22.5], inDays: 30, places: 1, years: 3, certs: ['safety', 'height', 'licence'], ago: 2, text: 'We are three roofers and we want a fourth. You lay slate, cut valleys and form zinc gutters on houses near the river.\n\nWe stop when it rains hard, and those hours are paid.' },
  { by: 4, title: 'Timber frame carpenter', trade: 'carpenter', city: 'Bordeaux', contract: 'project', pay: [17.5, 20], inDays: 26, places: 2, years: 1, housing: true, certs: ['height'], ago: 10, text: 'You put up timber roofs that we cut in the workshop. Each roof takes two to three days with a small crane.\n\nWe spend the week in Bordeaux and pay for the hotel and evening meal.' },
  { by: 5, title: 'Painter, city library', trade: 'painter', city: 'Luxembourg', contract: 'temporary', pay: [17.5, 20], inDays: 16, places: 4, years: 2, transport: true, certs: ['safety'], ago: 3, text: 'You prepare and paint the reading rooms of a library: filling, sanding, two coats, and clean lines along oak panels.\n\nWe bring people from Metz and Trier by minibus each morning.' },
  { by: 5, title: 'Façade insulation worker', trade: 'painter', city: 'Strasbourg', contract: 'permanent', pay: [17, 19.5], inDays: 48, places: 3, years: 1, certs: ['safety', 'scaffold'], ago: 12, text: 'You glue and anchor insulation boards, lay the mesh and finish with render. We work on schools and town halls, usually from March to November outside and inside in winter.' },
  { by: 5, title: 'Tiler for a swimming pool', trade: 'tiler', city: 'Luxembourg', contract: 'project', pay: [21, 25], inDays: 55, places: 2, years: 5, certs: ['safety'], ago: 6, text: 'A 25-metre public pool with small mosaic tiles and epoxy joints. You need steady hands and patience. We plan eleven weeks for the basin.' }
]

interface SampleWorker { email: string; name: string; trade: Trade; years: number; city: City; radius: number; rate: number | null; free: number; about: string; certs: [Cert, number | null][]; past: [string, string, string, string | null][]; phone?: string }
const WORKERS: SampleWorker[] = [
  { email: 'yassine@example.com', name: 'Yassine Amrani', trade: 'formwork', years: 5, city: 'Lyon', radius: 120, rate: 19, free: 10, phone: '+33 6 00 00 00 01', about: 'I set wall and slab formwork and read drawings without help. I like to leave the panels clean for the next team. I speak French, Arabic and some English.', certs: [['safety', 520], ['height', 14], ['firstaid', 300]], past: [['Formwork carpenter', 'Alpes Béton', '2023-03', null], ['Labourer, then carpenter', 'Chantiers du Rhône', '2020-09', '2023-02']] },
  { email: 'ionut@example.com', name: 'Ionuț Marin', trade: 'formwork', years: 9, city: 'Grenoble', radius: 200, rate: 20, free: 0, about: 'Climbing formwork and bridges. I have led a team of four.', certs: [['safety', 700], ['height', 400], ['scaffold', 200]], past: [['Team leader, formwork', 'Podul SRL', '2019-02', null]] },
  { email: 'mateo@example.com', name: 'Mateo Rossi', trade: 'carpenter', years: 4, city: 'Lyon', radius: 60, rate: 18, free: 20, about: 'Roof carpentry and stairs. I am learning formwork.', certs: [['safety', 100], ['licence', null]], past: [['Carpenter', 'Rossi e Figli', '2021-05', null]] },
  { email: 'fatou@example.com', name: 'Fatou Diallo', trade: 'rebar', years: 3, city: 'Marseille', radius: 80, rate: 17, free: 5, about: 'Steel fixer on foundations and slabs. Fast with splices, careful with cover.', certs: [['safety', 610]], past: [['Steel fixer', 'Sud Fondations', '2022-10', null]] },
  { email: 'piotr@example.com', name: 'Piotr Zieliński', trade: 'electrician', years: 7, city: 'Rotterdam', radius: 70, rate: 24, free: 15, about: 'Homes and small offices, from cable trays to final tests.', certs: [['safety', 800], ['electrical', 380], ['licence', null]], past: [['Electrician', 'Elektro-Bud', '2018-04', '2025-11']] },
  { email: 'emre@example.com', name: 'Emre Kaya', trade: 'crane', years: 8, city: 'Cologne', radius: 100, rate: 26, free: 30, about: 'Tower cranes up to 60 metres. Calm on the radio.', certs: [['safety', 420], ['crane', 640], ['height', 500]], past: [['Crane operator', 'Rhein Kran', '2017-08', null]] },
  { email: 'joao@example.com', name: 'João Ferreira', trade: 'mason', years: 12, city: 'Luxembourg', radius: 150, rate: 21, free: 25, about: 'Brick, block and natural stone. I also train apprentices.', certs: [['safety', 250], ['scaffold', 330], ['firstaid', 90]], past: [['Mason', 'Ferreira & Filhos', '2014-01', null]] },
  { email: 'lotte@example.com', name: 'Lotte Jansen', trade: 'plumber', years: 4, city: 'Utrecht', radius: 60, rate: 23, free: 12, about: 'Heating systems in renovated homes. I solder and press.', certs: [['safety', 450], ['licence', null]], past: [['Heating installer', 'Warm Thuis', '2021-09', null]] },
  { email: 'karim@example.com', name: 'Karim Haddad', trade: 'mason', years: 6, city: 'Brussels', radius: 90, rate: 19.5, free: 8, about: 'Bricklayer with lime mortar experience on old houses.', certs: [['safety', 540], ['scaffold', -20]], past: [['Bricklayer', 'Pierre & Chaux', '2020-02', null]] },
  { email: 'anna@example.com', name: 'Anna Nowak', trade: 'painter', years: 5, city: 'Strasbourg', radius: 200, rate: 18.5, free: 3, about: 'Interior painting and wallpaper. Very clean edges.', certs: [['safety', 600]], past: [['Painter', 'Kolor Studio', '2020-06', null]] },
  { email: 'samuel@example.com', name: 'Samuel Okoro', trade: 'steel', years: 6, city: 'Frankfurt', radius: 120, rate: 24, free: 18, about: 'Steel erection and MAG welding on tall buildings.', certs: [['safety', 380], ['height', 290], ['welding', 210]], past: [['Steel erector', 'Mainstahl', '2019-10', null]] },
  { email: 'hugo@example.com', name: 'Hugo Petit', trade: 'labourer', years: 1, city: 'Lyon', radius: 40, rate: null, free: 0, about: 'One year on site. I want to become a formwork carpenter.', certs: [['safety', 330]], past: [['Labourer', 'Rhône Travaux', '2025-10', null]] },
  { email: 'viktor@example.com', name: 'Viktor Kovač', trade: 'digger', years: 10, city: 'Berlin', radius: 100, rate: 22, free: 9, about: 'Excavators from 5 to 30 tonnes, with and without GPS.', certs: [['safety', 700], ['digger', 480], ['licence', null]], past: [['Machine operator', 'Tiefbau Nord', '2016-03', null]] },
  { email: 'ines@example.com', name: 'Inès Moreau', trade: 'tiler', years: 6, city: 'Antwerp', radius: 80, rate: 22, free: 22, about: 'Bathrooms, large formats and mosaic.', certs: [['safety', 410]], past: [['Tiler', 'Carreaux Moreau', '2019-01', null]] }
]

/** Applications to the demo company, so its board is not empty: job, worker, steps, message. */
const APPLICATIONS: [job: number, worker: number, steps: Status[], message: string][] = [
  [0, 1, ['sent', 'viewed', 'shortlisted'], 'I have worked with Peri and Doka for nine years and I can start next week.'],
  [0, 2, ['sent', 'viewed'], 'I am a carpenter and I want to move to formwork. I learn fast and I live ten minutes away.'],
  [0, 11, ['sent'], 'I have one year on site and I already help the formwork team.'],
  [2, 1, ['sent', 'viewed', 'interview'], 'I have led a team of four on bridges and I am ready for a bigger one.'],
  [3, 3, ['sent', 'viewed', 'shortlisted', 'offer'], 'Foundations are what I do every day. I live in Marseille.'],
  [1, 6, ['sent', 'viewed'], 'Clean joints are my favourite part of the job.'],
  [15, 0, ['sent', 'viewed', 'interview'], 'I have five years in formwork and I would like to learn climbing systems.'],
  [4, 0, ['sent', 'viewed', 'rejected'], 'I would like to work on old buildings.']
]
const MESSAGES: [application: number, fromWorker: boolean, body: string][] = [
  [6, false, 'Hello Yassine, thank you for applying. Can we call on Thursday at 17:00?'],
  [6, true, 'Hello, yes, Thursday at 17:00 is good for me.'],
  [6, false, 'Great. Please have your height certificate ready, because it ends soon.'],
  [3, true, 'Good morning, is the interview at your office or on site?']
]

export async function fillSample(db: Db, now = new Date(), rounds?: number) {
  const hash = await hashPassword(DEMO.password, rounds)
  const at = (days: number, hours = 0) => new Date(now.getTime() + days * 86400_000 + hours * 3600_000).toISOString()
  const day = (days: number) => at(days).slice(0, 10)
  transaction(db, () => {
    const user = (email: string, role: string, name: string) => db.run(`INSERT INTO users (email, password, role, name, created) VALUES (?, ?, ?, ?, ?)`, email, hash, role, name, at(-90))
    const companies = COMPANIES.map(([email, person, company, city, size, about]) => {
      const id = user(email, 'company', person)
      db.run(`INSERT INTO companies (user_id, company, city, size, about) VALUES (?, ?, ?, ?, ?)`, id, company, city, size, about)
      return id
    })
    const workers = WORKERS.map((w) => {
      const id = user(w.email, 'worker', w.name)
      db.run(`INSERT INTO workers (user_id, trade, years, city, radius, rate, available, phone, about) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, w.trade, w.years, w.city, w.radius, w.rate, day(w.free), w.phone ?? '', w.about)
      for (const [code, ends] of w.certs) db.run(`INSERT INTO worker_certs (user_id, code, expires) VALUES (?, ?, ?)`, id, code, ends === null ? null : day(ends))
      for (const p of w.past) db.run(`INSERT INTO worker_past (user_id, title, company, since, until) VALUES (?, ?, ?, ?, ?)`, id, ...p)
      return id
    })
    const jobs = JOBS.map((j) => {
      const id = db.run(`INSERT INTO jobs (company_id, title, trade, city, contract, pay_min, pay_max, start, positions, years, housing, transport, description, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        companies[j.by]!, j.title, j.trade, j.city, j.contract, j.pay[0], j.pay[1], day(j.inDays), j.places, j.years, Number(j.housing ?? false), Number(j.transport ?? false), j.text, at(-j.ago, -2))
      for (const c of j.certs) db.run(`INSERT INTO job_certs (job_id, code) VALUES (?, ?)`, id, c)
      return id
    })
    const applications = APPLICATIONS.map(([job, worker, steps, message], n) => {
      const start = -steps.length - (n % 3) * 0.3
      const offer = steps.at(-1) === 'offer' ? JOBS[job]! : null
      const id = db.run(`INSERT INTO applications (job_id, worker_id, status, message, offer_pay, offer_start, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        jobs[job]!, workers[worker]!, steps.at(-1)!, message, offer ? offer.pay[1] : null, offer ? day(offer.inDays) : null, at(start), at(start + steps.length - 1))
      steps.forEach((s, i) => db.run(`INSERT INTO steps (application_id, status, by, at) VALUES (?, ?, ?, ?)`, id, s, i ? 'company' : 'worker', at(start + i)))
      return { id, worker: workers[worker]!, company: companies[JOBS[job]!.by]!, job: JOBS[job]!, jobId: jobs[job]! }
    })
    MESSAGES.forEach(([app, fromWorker, body], i) => {
      const a = applications[app]!
      db.run(`INSERT INTO messages (application_id, sender_id, body, at, read) VALUES (?, ?, ?, ?, ?)`, a.id, fromWorker ? a.worker : a.company, body, at(-1, i), Number(i < 2))
    })
    const alert = (userId: number, kind: string, data: object, when: number) => db.run(`INSERT INTO alerts (user_id, kind, data, at) VALUES (?, ?, ?, ?)`, userId, kind, JSON.stringify(data), at(when))
    alert(workers[0]!, 'status', { application: applications[7]!.id, title: JOBS[4]!.title, status: 'rejected' }, -2)
    alert(workers[0]!, 'invited', { job: jobs[0]!, title: JOBS[0]!.title, company: COMPANIES[0]![2] }, -0.6)
    db.run(`INSERT INTO invites (worker_id, job_id, created) VALUES (?, ?, ?)`, workers[0]!, jobs[0]!, at(-0.6))
    db.run(`INSERT INTO saved (worker_id, job_id) VALUES (?, ?)`, workers[0]!, jobs[8]!)
    alert(companies[0]!, 'applied', { application: applications[2]!.id, job: jobs[0]!, title: JOBS[0]!.title, name: WORKERS[11]!.name }, -1)
  })
}
