import type { Cert, City, Contract, Status, Trade } from './catalog.ts'
import { hashPassword } from './crypto.ts'
import { transaction, type Db } from './db.ts'

/** Invented people and companies, so every screen has something real to show. Phone and ICE numbers are placeholders. */
export const DEMO = { worker: 'yassine@example.com', company: 'salma@example.com', password: 'maallem-demo' }

const COMPANIES: [email: string, person: string, company: string, city: City, size: string, about: string][] = [
  ['salma@example.com', 'Salma Bennani', 'Tafukt Bâtiment', 'Casablanca', '51-250', 'Nous construisons le gros œuvre d’écoles, de cliniques et de logements autour de Casablanca. Des équipes de huit, un chef de chantier, et la même équipe des fondations à la terrasse.'],
  ['hamza@example.com', 'Hamza Ouali', 'Riad Ouali Rénovation', 'Marrakech', '11-50', 'Une entreprise familiale. Nous restaurons des riads et des maisons anciennes avec des maâlems de la médina.'],
  ['nadia@example.com', 'Nadia El Fassi', 'Sebou Fluides', 'Rabat', '51-250', 'Électricité, plomberie et climatisation pour les logements et les bureaux entre Rabat et Kénitra.'],
  ['omar@example.com', 'Omar Tazi', 'Détroit Grands Chantiers', 'Tanger', '250+', 'Tours, usines et entrepôts dans le nord. Nous avons nos grues et notre propre centre de formation.'],
  ['brahim@example.com', 'Brahim Aït Lahcen', 'Ifassen Artisanat', 'Fès', '1-10', 'Zellige, gebs et bois sculpté. Une petite équipe et un travail soigné, fait à la main.'],
  ['khadija@example.com', 'Khadija Amzil', 'Amzil Finitions', 'Agadir', '11-50', 'Peinture, étanchéité et aluminium pour les hôtels, les écoles et les villas du Souss.']
]

interface SampleJob { by: number; title: string; trade: Trade; city: City; contract: Contract; pay: [number, number]; inDays: number; places: number; years: number; housing?: true; transport?: true; certs: Cert[]; ago: number; text: string }
const JOBS: SampleJob[] = [
  { by: 0, title: 'Coffreur, extension d’une école', trade: 'formwork', city: 'Casablanca', contract: 'project', pay: [230, 290], inDays: 21, places: 4, years: 2, transport: true, certs: ['safety', 'height'], ago: 1, text: 'Vous montez le coffrage des voiles et des dalles pour une école de trois niveaux à Sidi Maârouf.\n\nVous travaillez à deux, vous lisez des plans simples, puis vous décoffrez et nettoyez les panneaux pour le coulage suivant. La grue est sur place toute la journée.\n\nDu lundi au vendredi de 8 h à 17 h, samedi matin jusqu’à midi. Un minibus part de Hay Hassani chaque matin.' },
  { by: 0, title: 'بنّاء لجدران سكن اجتماعي', trade: 'mason', city: 'Mohammedia', contract: 'permanent', pay: [220, 270], inDays: 35, places: 6, years: 3, housing: true, certs: ['safety'], ago: 3, text: 'نبحث عن بنّاء يتقن الياجور والتلييس ويهتم بنظافة العمل.\n\nالورش يضم أربع عمارات في المحمدية. تعمل مع مساعد يجهز لك الياجور والإسمنت.\n\nنوفر غرفة قرب الورش لمن يسكن بعيداً. العمل من الثامنة صباحاً إلى الخامسة مساءً.' },
  { by: 0, title: 'Chef de chantier, 42 logements', trade: 'foreman', city: 'Casablanca', contract: 'permanent', pay: [420, 550], inDays: 50, places: 1, years: 8, certs: ['safety', 'firstaid', 'licence'], ago: 6, text: 'Vous dirigez une équipe de vingt personnes sur le gros œuvre d’un immeuble R+6.\n\nVous préparez la semaine, commandez le béton, contrôlez le ferraillage avant chaque coulage et faites le point sécurité du lundi. Vous travaillez avec un seul conducteur de travaux.\n\nVéhicule de service inclus.' },
  { by: 0, title: 'Ferrailleur, fondations d’une clinique', trade: 'rebar', city: 'Settat', contract: 'temporary', pay: [200, 250], inDays: 10, places: 5, years: 1, housing: true, transport: true, certs: ['safety'], ago: 0, text: 'Quatre mois de fondations pour une nouvelle clinique. Vous coupez, pliez et ligaturez l’acier à partir des plans de ferraillage.\n\nUne partie des cages arrive déjà assemblée. Vous les posez, faites les recouvrements et mettez les cales.\n\nLogement partagé payé par l’entreprise, deux personnes par chambre.' },
  { by: 1, title: 'Maâlem maçon, restauration d’un riad', trade: 'mason', city: 'Marrakech', contract: 'permanent', pay: [260, 340], inDays: 28, places: 2, years: 5, certs: ['safety', 'scaffold'], ago: 2, text: 'Nous restaurons un riad du XIXe siècle dans la médina. Vous réparez les murs en terre et en brique, reconstruisez des arcs et travaillez à la chaux.\n\nUne expérience du tadelakt est un plus. Sinon, nos maâlems vous montrent.' },
  { by: 1, title: 'Menuisier bois, portes et plafonds', trade: 'carpenter', city: 'Marrakech', contract: 'permanent', pay: [230, 300], inDays: 42, places: 1, years: 3, certs: ['safety', 'licence'], ago: 8, text: 'Vous restaurez des portes anciennes et posez des plafonds en bois de cèdre. La moitié de la semaine se passe à l’atelier, l’autre sur le chantier.\n\nVous conduisez une de nos camionnettes, le permis B est donc nécessaire.' },
  { by: 1, title: 'مساعد بناء، بدون خبرة', trade: 'labourer', city: 'Marrakech', contract: 'temporary', pay: [150, 170], inDays: 7, places: 8, years: 0, transport: true, certs: [], ago: 0, text: 'ستة أشهر في ورش ترميم قرب المدينة القديمة. تنقل المواد، تخلط الإسمنت، تنظف وتساعد البنّائين.\n\nهذه فرصة جيدة لأول عمل في البناء. ندفع لك تكوين السلامة في الأسبوع الأول ونعطيك الحذاء والخوذة والقفازات.' },
  { by: 1, title: 'Carreleur, 60 chambres d’hôtel', trade: 'tiler', city: 'Essaouira', contract: 'project', pay: [230, 300], inDays: 30, places: 3, years: 3, housing: true, certs: ['safety'], ago: 5, text: 'Soixante salles de bain identiques dans un hôtel en bord de mer. Grands carreaux au mur, douche à l’italienne et plinthes.\n\nLe support est prêt et le matériel est à chaque étage. Vous avancez étage par étage avec un partenaire.' },
  { by: 2, title: 'Électricien, logements neufs', trade: 'electrician', city: 'Rabat', contract: 'permanent', pay: [240, 310], inDays: 25, places: 4, years: 2, certs: ['ofppt', 'safety', 'electrical'], ago: 1, text: 'Vous câblez des appartements neufs, du tableau à la dernière prise. Un appartement prend environ trois jours à deux.\n\nVous tirez les câbles, montez les tableaux et testez votre travail. Le chef d’équipe parle français, arabe et amazighe.' },
  { by: 2, title: 'Plombier, chauffe-eau solaires', trade: 'plumber', city: 'Kénitra', contract: 'permanent', pay: [230, 300], inDays: 32, places: 3, years: 3, certs: ['safety', 'licence'], ago: 4, text: 'Vous posez des chauffe-eau solaires sur les terrasses et vous raccordez l’eau chaude dans les appartements.\n\nLe fabricant vous forme pendant trois jours avant de commencer. Vous avez une camionnette avec tout l’outillage.' },
  { by: 2, title: 'Électricien, tour de bureaux', trade: 'electrician', city: 'Casablanca', contract: 'project', pay: [280, 360], inDays: 60, places: 6, years: 5, certs: ['ofppt', 'safety', 'electrical', 'height'], ago: 9, text: 'Onze étages de bureaux près de la gare Casa-Port. Vous posez les chemins de câbles, les boîtes de sol et l’éclairage de secours à partir des plans.\n\nLe chantier dure quatorze mois.' },
  { by: 2, title: 'Plombier, école et internat', trade: 'plumber', city: 'Khénifra', contract: 'temporary', pay: [220, 270], inDays: 14, places: 2, years: 2, housing: true, transport: true, certs: ['safety'], ago: 2, text: 'Trois mois de plomberie dans une école et son internat : cuivre, PPR et évacuations en PVC, avec un essai de pression à la fin de chaque zone.\n\nLogement et repas de midi payés.' },
  { by: 3, title: 'Grutier, grue à tour', trade: 'crane', city: 'Tanger', contract: 'permanent', pay: [360, 450], inDays: 40, places: 2, years: 3, housing: true, certs: ['safety', 'crane', 'height'], ago: 3, text: 'Vous conduisez une grue à tour sur un chantier de bureaux de dix-sept étages.\n\nVous travaillez avec deux chefs de manœuvre formés et une radio. La cabine est climatisée.\n\nDeux grutiers se partagent la journée, personne ne reste en haut plus de cinq heures.' },
  { by: 3, title: 'Soudeur monteur, charpente métallique', trade: 'steel', city: 'Tanger', contract: 'project', pay: [280, 370], inDays: 45, places: 8, years: 3, housing: true, transport: true, certs: ['safety', 'height', 'welding'], ago: 7, text: 'Vous montez, boulonnez et soudez la charpente d’une usine de 9 000 m² près du port.\n\nLe plan de montage est clair et un inspecteur contrôle les soudures. Vous travaillez toujours attaché, depuis des nacelles.' },
  { by: 3, title: 'سائق حفّارة، ورش سكني', trade: 'digger', city: 'Tétouan', contract: 'temporary', pay: [300, 380], inDays: 12, places: 2, years: 2, certs: ['safety', 'digger'], ago: 1, text: 'حفر طابق تحت أرضي بحفّارة 24 طناً، ثم الردم وتسوية الأرض. الآلة جديدة ومجهزة بنظام تحديد المواقع ونعلمك كيف تستعمله.\n\nمدة العمل ثلاثة أشهر، ستة أيام في الأسبوع.' },
  { by: 3, title: 'Coffreur, noyau d’une tour', trade: 'formwork', city: 'Tanger', contract: 'permanent', pay: [250, 330], inDays: 38, places: 6, years: 3, housing: true, transport: true, certs: ['safety', 'height'], ago: 0, text: 'Vous travaillez sur le coffrage grimpant de la cage d’ascenseur. Une levée tous les quatre jours.\n\nVous montez, réglez et décoffrez, et vous posez les réservations. Nous vous formons une semaine dans notre centre avant de monter.\n\nChambre meublée gratuite les trois premiers mois.' },
  { by: 3, title: 'Manœuvre, équipe béton', trade: 'labourer', city: 'Oujda', contract: 'project', pay: [150, 180], inDays: 20, places: 10, years: 0, housing: true, certs: ['safety'], ago: 4, text: 'Les jours de coulage, vous guidez le tuyau, étalez, vibrez et tirez le béton à la règle. Les autres jours, vous nettoyez les panneaux et rangez le chantier.\n\nCeux qui apprennent vite passent dans l’équipe de coffrage.' },
  { by: 4, title: 'Maâlem zellige, fontaine et patio', trade: 'zellige', city: 'Fès', contract: 'project', pay: [320, 450], inDays: 30, places: 2, years: 5, certs: [], ago: 2, text: 'Vous posez le zellige d’une fontaine murale et d’un patio de 80 m² : étoiles à huit et à seize branches, taillées à la main dans notre atelier.\n\nVous composez à l’envers, coulez le mortier et finissez les joints. Nous cherchons des mains patientes.' },
  { by: 4, title: 'معلم جبّاس، نقش وأقواس', trade: 'plasterer', city: 'Meknès', contract: 'project', pay: [280, 380], inDays: 26, places: 2, years: 4, housing: true, certs: ['scaffold'], ago: 1, text: 'نقش الجبص على أقواس وسقف دار ضيافة في مكناس. الرسم جاهز، وأنت تنقله على الجبص وتنقشه باليد.\n\nالعمل ثلاثة أشهر تقريباً، والسكن والأكل على حساب الشركة طيلة الأسبوع.' },
  { by: 5, title: 'Peintre, lycée et bibliothèque', trade: 'painter', city: 'Agadir', contract: 'temporary', pay: [190, 240], inDays: 16, places: 4, years: 2, transport: true, certs: ['safety'], ago: 3, text: 'Vous préparez et peignez les salles d’un lycée : enduit, ponçage, deux couches, et des lignes propres le long du bois.\n\nNous passons prendre l’équipe à Inezgane chaque matin en minibus.' },
  { by: 5, title: 'Étancheur, terrasses d’immeubles', trade: 'waterproofer', city: 'Agadir', contract: 'permanent', pay: [210, 270], inDays: 48, places: 3, years: 1, certs: ['safety', 'height'], ago: 12, text: 'Vous posez la forme de pente, la membrane bitumineuse au chalumeau et la protection. Chaque terrasse est testée à l’eau pendant 48 heures.\n\nEn été, nous commençons à 6 h 30 pour éviter la chaleur.' },
  { by: 5, title: 'Poseur aluminium, fenêtres et façades', trade: 'aluminium', city: 'Taroudant', contract: 'project', pay: [220, 290], inDays: 22, places: 2, years: 2, transport: true, certs: ['safety', 'licence'], ago: 6, text: 'Vous posez des fenêtres coulissantes, des garde-corps et une façade vitrée dans un hôpital neuf.\n\nLes cadres sont fabriqués dans notre atelier à Agadir. Vous réglez, fixez et faites les joints.' }
]

interface SampleWorker { email: string; name: string; trade: Trade; years: number; city: City; radius: number; rate: number | null; free: number; about: string; certs: [Cert, number | null][]; past: [string, string, string, string | null][] }
const WORKERS: SampleWorker[] = [
  { email: 'yassine@example.com', name: 'Yassine Amrani', trade: 'formwork', years: 5, city: 'Casablanca', radius: 100, rate: 250, free: 10, about: 'Je monte le coffrage des voiles et des dalles et je lis les plans sans aide. Je laisse les panneaux propres pour l’équipe suivante. Je parle arabe, français et amazighe.', certs: [['ofppt', null], ['safety', 520], ['height', 14], ['firstaid', 300]], past: [['Coffreur', 'Chaouia Béton', '2023-03', null], ['Manœuvre, puis coffreur', 'Chantiers Anfa', '2020-09', '2023-02']] },
  { email: 'lahcen@example.com', name: 'Lahcen Oubella', trade: 'formwork', years: 9, city: 'Settat', radius: 200, rate: 280, free: 0, about: 'Coffrage grimpant et ouvrages d’art. J’ai dirigé une équipe de quatre.', certs: [['safety', 700], ['height', 400], ['scaffold', 200]], past: [['Chef d’équipe coffrage', 'Ponts du Centre', '2019-02', null]] },
  { email: 'mehdi@example.com', name: 'Mehdi Raji', trade: 'carpenter', years: 4, city: 'Casablanca', radius: 50, rate: 230, free: 20, about: 'Menuiserie bois et escaliers. J’apprends le coffrage.', certs: [['ofppt', null], ['safety', 100], ['licence', null]], past: [['Menuisier', 'Atelier Raji', '2021-05', null]] },
  { email: 'mustapha@example.com', name: 'Mustapha Chafik', trade: 'rebar', years: 3, city: 'Settat', radius: 100, rate: 220, free: 5, about: 'فرّاي في الأساسات والبلاطات. سريع في الربط ودقيق في المسافات.', certs: [['safety', 610]], past: [['Ferrailleur', 'Chaouia Fondations', '2022-10', null]] },
  { email: 'soukaina@example.com', name: 'Soukaina Idrissi', trade: 'electrician', years: 7, city: 'Rabat', radius: 100, rate: 290, free: 15, about: 'Logements et petits bureaux, des chemins de câbles aux essais.', certs: [['ofppt', null], ['safety', 800], ['electrical', 380], ['licence', null]], past: [['Électricienne', 'Bouregreg Élec', '2018-04', '2026-11']] },
  { email: 'rachid@example.com', name: 'Rachid Benali', trade: 'crane', years: 8, city: 'Tanger', radius: 200, rate: 400, free: 30, about: 'Grues à tour jusqu’à 60 mètres. Calme à la radio.', certs: [['safety', 420], ['crane', 640], ['height', 500]], past: [['Grutier', 'Levage du Nord', '2017-08', null]] },
  { email: 'hassan@example.com', name: 'Hassan Aït Baha', trade: 'mason', years: 14, city: 'Mohammedia', radius: 100, rate: 260, free: 25, about: 'معلم بناء. الياجور والحجر والتلييس، وأعلّم الشباب أيضاً.', certs: [['safety', 250], ['scaffold', 330], ['firstaid', 90]], past: [['Maâlem maçon', 'Chantiers Fédala', '2012-01', null]] },
  { email: 'ayoub@example.com', name: 'Ayoub Lamrini', trade: 'plumber', years: 4, city: 'Kénitra', radius: 100, rate: 260, free: 12, about: 'Plomberie, chauffe-eau et climatisation dans les logements.', certs: [['ofppt', null], ['safety', 450], ['licence', null]], past: [['Plombier', 'Gharb Confort', '2021-09', null]] },
  { email: 'abdellah@example.com', name: 'Abdellah Naciri', trade: 'mason', years: 6, city: 'Marrakech', radius: 100, rate: 270, free: 8, about: 'Maçonnerie à la chaux et tadelakt dans les maisons anciennes.', certs: [['safety', 540], ['scaffold', -20]], past: [['Maçon', 'Médina Chaux', '2020-02', null]] },
  { email: 'fatima@example.com', name: 'Fatima Zahra Idar', trade: 'painter', years: 5, city: 'Inezgane', radius: 200, rate: 210, free: 3, about: 'Peinture intérieure et papier peint. Des bords très propres.', certs: [['ofppt', null], ['safety', 600]], past: [['Peintre', 'Couleurs du Souss', '2020-06', null]] },
  { email: 'mamadou@example.com', name: 'Mamadou Diop', trade: 'steel', years: 6, city: 'Tanger', radius: 200, rate: 320, free: 18, about: 'Montage de charpente et soudure MAG en hauteur.', certs: [['safety', 380], ['height', 290], ['welding', 210]], past: [['Soudeur monteur', 'Métal Boughaz', '2019-10', null]] },
  { email: 'anas@example.com', name: 'Anas Khalfi', trade: 'labourer', years: 1, city: 'Berrechid', radius: 50, rate: null, free: 0, about: 'سنة واحدة في الورش. أريد أن أصبح كوفرور.', certs: [['safety', 330]], past: [['Manœuvre', 'Berrechid Travaux', '2025-10', null]] },
  { email: 'driss@example.com', name: 'Driss Boukhari', trade: 'zellige', years: 18, city: 'Fès', radius: 500, rate: 400, free: 9, about: 'Maâlem zellige, formé par mon père. Étoiles, frises et fontaines.', certs: [], past: [['Maâlem zellige', 'Atelier Boukhari', '2008-03', null]] },
  { email: 'said@example.com', name: 'Saïd Ouhaddou', trade: 'digger', years: 10, city: 'Tétouan', radius: 200, rate: 340, free: 9, about: 'Pelles de 5 à 30 tonnes, avec et sans GPS.', certs: [['safety', 700], ['digger', 480], ['licence', null]], past: [['Conducteur d’engins', 'Terrassement Rif', '2016-03', null]] },
  { email: 'younes@example.com', name: 'Younes Alaoui', trade: 'plasterer', years: 7, city: 'Meknès', radius: 200, rate: 320, free: 6, about: 'جبّاس، نقش باليد وأسقف مزخرفة.', certs: [['scaffold', 260]], past: [['Maâlem gebs', 'Dar Ismaïlia', '2019-01', null]] }
]

/** Applications to the demo company, so its board is not empty: job, worker, steps, message. */
const APPLICATIONS: [job: number, worker: number, steps: Status[], message: string][] = [
  [0, 1, ['sent', 'viewed', 'shortlisted'], 'Je fais du coffrage depuis neuf ans et je peux commencer la semaine prochaine.'],
  [0, 2, ['sent', 'viewed'], 'Je suis menuisier et je veux passer au coffrage. J’apprends vite et j’habite à dix minutes.'],
  [0, 11, ['sent'], 'السلام عليكم، عندي سنة من الخبرة وأساعد فريق الكوفراج كل يوم.'],
  [2, 1, ['sent', 'viewed', 'interview'], 'J’ai dirigé une équipe de quatre sur des ponts et je suis prêt pour une équipe plus grande.'],
  [3, 3, ['sent', 'viewed', 'shortlisted', 'offer'], 'Les fondations sont mon travail de tous les jours. J’habite à Settat.'],
  [1, 6, ['sent', 'viewed'], 'السلام عليكم، أشتغل في البناء منذ 14 سنة وأسكن في المحمدية.'],
  [15, 0, ['sent', 'viewed', 'interview'], 'J’ai cinq ans de coffrage et j’aimerais apprendre les systèmes grimpants.'],
  [4, 0, ['sent', 'viewed', 'rejected'], 'J’aimerais travailler sur des maisons anciennes.']
]
const MESSAGES: [application: number, fromWorker: boolean, body: string][] = [
  [6, false, 'Bonjour Yassine, merci pour votre candidature. On peut s’appeler jeudi à 17 h ?'],
  [6, true, 'Bonjour, oui, jeudi à 17 h c’est bon pour moi.'],
  [6, false, 'Parfait. Préparez votre attestation de travail en hauteur, elle se termine bientôt.'],
  [3, true, 'Bonjour, l’entretien est au bureau ou sur le chantier ?']
]

export async function fillSample(db: Db, now = new Date(), rounds?: number) {
  const hash = await hashPassword(DEMO.password, rounds)
  const at = (days: number, hours = 0) => new Date(now.getTime() + days * 86400_000 + hours * 3600_000).toISOString()
  const day = (days: number) => at(days).slice(0, 10)
  transaction(db, () => {
    const user = (email: string, role: string, name: string, phone: string | null) => db.run(`INSERT INTO users (email, phone, password, role, name, created) VALUES (?, ?, ?, ?, ?, ?)`, email, phone, hash, role, name, at(-90))
    const companies = COMPANIES.map(([email, person, company, city, size, about], n) => {
      const id = user(email, 'company', person, null)
      db.run(`INSERT INTO companies (user_id, company, city, size, ice, about) VALUES (?, ?, ?, ?, ?, ?)`, id, company, city, size, String(n + 1).padStart(15, '0'), about)
      return id
    })
    const workers = WORKERS.map((w, n) => {
      const id = user(w.email, 'worker', w.name, `+2126000000${String(n + 1).padStart(2, '0')}`)
      db.run(`INSERT INTO workers (user_id, trade, years, city, radius, rate, available, about) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, id, w.trade, w.years, w.city, w.radius, w.rate, day(w.free), w.about)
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
