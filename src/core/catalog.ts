export const TRADES = ['mason', 'formwork', 'rebar', 'steel', 'waterproofer', 'plasterer', 'zellige', 'tiler', 'painter', 'electrician', 'plumber', 'aluminium', 'carpenter', 'crane', 'digger', 'labourer', 'foreman'] as const
export type Trade = (typeof TRADES)[number]

/** Trades close enough that a worker could reasonably be asked to do both. */
export const RELATED: Partial<Record<Trade, Trade[]>> = {
  mason: ['formwork', 'tiler', 'labourer'], formwork: ['carpenter', 'rebar', 'mason'], rebar: ['formwork', 'steel'], steel: ['rebar', 'aluminium'], waterproofer: ['mason'], plasterer: ['painter'],
  zellige: ['tiler'], tiler: ['zellige', 'mason'], painter: ['plasterer'], aluminium: ['steel', 'carpenter'], carpenter: ['formwork', 'aluminium'], crane: ['digger'], digger: ['crane'], labourer: ['mason']
}

/** What people really type: French, Arabic, and Darija in both alphabets. */
export const TRADE_WORDS: Record<Trade, string> = {
  mason: 'mason maçon maçonnerie bennay بناء ماصو', formwork: 'formwork coffreur coffrage boiseur كوفراج نجار القوالب', rebar: 'rebar steel fixer ferrailleur ferraillage فراي حداد التسليح', steel: 'steel erector charpente métallique soudeur soudure soudor سودور لحام حداد',
  waterproofer: 'waterproofing étanchéité étancheur عزل العزل المائي', plasterer: 'plasterer plâtrier plâtre staff gebs jebs gebbas jebbas جباس جبص كباص', zellige: 'zellige zellij zelij zlayji زليج زلايجي', tiler: 'tiler carreleur carrelage kerrelage كارلاج بلاط',
  painter: 'painter peintre peinture sebbagh صباغ صباغة', electrician: 'electrician électricien électricité trisian تريسيان كهربائي ضو', plumber: 'plumber plombier plomberie plombi بلومبي سباك', aluminium: 'aluminium menuisier alu المنيوم الومنيوم',
  carpenter: 'carpenter menuisier bois nejjar نجار خشب', crane: 'crane grutier grue رافعة كرو', digger: 'excavator pelle engin conducteur pelliste تراكس حفارة', labourer: 'labourer manœuvre aide khddam خدام مساعد', foreman: 'foreman chef de chantier رئيس الورش شاف'
}

export const CERTS = ['ofppt', 'safety', 'height', 'scaffold', 'firstaid', 'electrical', 'welding', 'crane', 'digger', 'licence'] as const
export type Cert = (typeof CERTS)[number]

export const CONTRACTS = ['permanent', 'temporary', 'project'] as const
export type Contract = (typeof CONTRACTS)[number]

/** Morocco's twelve administrative regions, from north to south. */
export const REGIONS = ['TTA', 'ORI', 'FES', 'RSK', 'BMK', 'CAS', 'MAR', 'DRA', 'SOU', 'GUE', 'LAA', 'DAK'] as const
export type Region = (typeof REGIONS)[number]

/** City: region, latitude, longitude, name in Arabic. Used for real distances, with no map service. */
export const CITIES = {
  Tanger: ['TTA', 35.77, -5.8, 'طنجة'], Tétouan: ['TTA', 35.572, -5.372, 'تطوان'], Larache: ['TTA', 35.193, -6.156, 'العرائش'], 'Al Hoceïma': ['TTA', 35.247, -3.937, 'الحسيمة'],
  Oujda: ['ORI', 34.681, -1.908, 'وجدة'], Nador: ['ORI', 35.174, -2.929, 'الناظور'], Berkane: ['ORI', 34.92, -2.32, 'بركان'],
  Fès: ['FES', 34.034, -5.0, 'فاس'], Meknès: ['FES', 33.895, -5.555, 'مكناس'], Taza: ['FES', 34.21, -4.01, 'تازة'], Ifrane: ['FES', 33.527, -5.107, 'إفران'],
  Rabat: ['RSK', 34.021, -6.841, 'الرباط'], Salé: ['RSK', 34.053, -6.798, 'سلا'], Témara: ['RSK', 33.928, -6.907, 'تمارة'], Kénitra: ['RSK', 34.261, -6.58, 'القنيطرة'],
  'Béni Mellal': ['BMK', 32.337, -6.35, 'بني ملال'], Khouribga: ['BMK', 32.881, -6.906, 'خريبكة'], Khénifra: ['BMK', 32.939, -5.668, 'خنيفرة'],
  Casablanca: ['CAS', 33.573, -7.59, 'الدار البيضاء'], Mohammedia: ['CAS', 33.686, -7.383, 'المحمدية'], Berrechid: ['CAS', 33.265, -7.588, 'برشيد'], Settat: ['CAS', 33.001, -7.617, 'سطات'], 'El Jadida': ['CAS', 33.254, -8.506, 'الجديدة'],
  Marrakech: ['MAR', 31.63, -7.989, 'مراكش'], Benguerir: ['MAR', 32.236, -7.954, 'ابن جرير'], Safi: ['MAR', 32.299, -9.237, 'آسفي'], Essaouira: ['MAR', 31.508, -9.76, 'الصويرة'],
  Errachidia: ['DRA', 31.931, -4.424, 'الرشيدية'], Ouarzazate: ['DRA', 30.919, -6.893, 'ورزازات'], Zagora: ['DRA', 30.33, -5.838, 'زاكورة'],
  Agadir: ['SOU', 30.428, -9.598, 'أكادير'], Inezgane: ['SOU', 30.355, -9.536, 'إنزكان'], Taroudant: ['SOU', 30.47, -8.877, 'تارودانت'], Tiznit: ['SOU', 29.697, -9.732, 'تيزنيت'],
  Guelmim: ['GUE', 28.987, -10.057, 'كلميم'], 'Sidi Ifni': ['GUE', 29.38, -10.173, 'سيدي إفني'], 'Tan-Tan': ['GUE', 28.438, -11.103, 'طانطان'],
  Laâyoune: ['LAA', 27.15, -13.2, 'العيون'], Dakhla: ['DAK', 23.685, -15.958, 'الداخلة']
} as const satisfies Record<string, readonly [Region, number, number, string]>
export type City = keyof typeof CITIES
export const CITY_NAMES = Object.keys(CITIES) as [City, ...City[]]
export const regionOf = (city: City): Region => CITIES[city][0]

/** Makes a search forgiving: no accents, no capitals, and one form for Arabic letters that people mix up. */
export const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0655\u0640]/g, '').replace(/œ/g, 'oe').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')

/** Turns any usual way of writing a Moroccan number into +212 and nine digits, or null. */
export function phoneNumber(text: string) {
  const m = /^(?:(?:\+|00)212|0)0?([5-7]\d{8})$/.exec(text.replace(/[\s.\-()\u2066-\u2069]/g, ''))
  return m ? `+212${m[1]}` : null
}
export const showPhone = (p: string) => p.replace(/^\+212(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '0$1 $2 $3 $4 $5')
/** 06 and 07 are mobile numbers, 05 is a landline and has no WhatsApp. */
export const isMobile = (p: string) => /^\+212[67]/.test(p)

export function distanceKm(a: City, b: City) {
  const [, latA, lonA] = CITIES[a], [, latB, lonB] = CITIES[b], rad = Math.PI / 180
  const h = Math.sin(((latB - latA) * rad) / 2) ** 2 + Math.cos(latA * rad) * Math.cos(latB * rad) * Math.sin(((lonB - lonA) * rad) / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)))
}

/**
 * Pay is gross, in dirhams, for a day of 8 hours.
 * SMIG: 17.92 DH an hour since 1 January 2026 (decree 2.25.983). Change it here when a new decree is published.
 * A month is 191 hours, the legal base for 44 hours a week.
 */
export const SMIG_HOUR = 17.92
export const MIN_DAY = Math.round(SMIG_HOUR * 8 * 100) / 100
export const MAX_DAY = 3000
export const DAYS_PER_MONTH = 191 / 8

export const STATUSES = ['sent', 'viewed', 'shortlisted', 'interview', 'offer', 'hired', 'rejected', 'declined', 'withdrawn'] as const
export type Status = (typeof STATUSES)[number]
export const FINAL: Status[] = ['hired', 'rejected', 'declined', 'withdrawn']

/** Who may move an application from one step to the next. Nothing else is accepted. */
export const MOVES: Record<'company' | 'worker', Partial<Record<Status, Status[]>>> = {
  company: {
    sent: ['viewed', 'shortlisted', 'interview', 'rejected'], viewed: ['shortlisted', 'interview', 'rejected'],
    shortlisted: ['interview', 'offer', 'rejected'], interview: ['shortlisted', 'offer', 'rejected'], offer: ['rejected']
  },
  worker: { sent: ['withdrawn'], viewed: ['withdrawn'], shortlisted: ['withdrawn'], interview: ['withdrawn'], offer: ['hired', 'declined'] }
}
