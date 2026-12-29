export const TRADES = ['mason', 'formwork', 'rebar', 'steel', 'carpenter', 'roofer', 'electrician', 'plumber', 'painter', 'tiler', 'crane', 'digger', 'labourer', 'foreman'] as const
export type Trade = (typeof TRADES)[number]

/** Trades close enough that a worker could reasonably be asked to do both. */
export const RELATED: Partial<Record<Trade, Trade[]>> = {
  mason: ['formwork', 'tiler', 'labourer'], formwork: ['carpenter', 'rebar', 'mason'], rebar: ['formwork', 'steel'], steel: ['rebar'],
  carpenter: ['formwork', 'roofer'], roofer: ['carpenter'], painter: ['tiler'], tiler: ['mason', 'painter'], crane: ['digger'], digger: ['crane'], labourer: ['mason']
}

export const CERTS = ['safety', 'height', 'scaffold', 'firstaid', 'electrical', 'welding', 'crane', 'digger', 'licence'] as const
export type Cert = (typeof CERTS)[number]

export const CONTRACTS = ['permanent', 'temporary', 'project'] as const
export type Contract = (typeof CONTRACTS)[number]

/** City: country, latitude, longitude. Used for real distances, with no map service. */
export const CITIES = {
  Paris: ['FR', 48.857, 2.352], Lyon: ['FR', 45.764, 4.836], Marseille: ['FR', 43.296, 5.37], Lille: ['FR', 50.629, 3.057], Toulouse: ['FR', 43.605, 1.444],
  Bordeaux: ['FR', 44.838, -0.579], Nantes: ['FR', 47.218, -1.554], Strasbourg: ['FR', 48.573, 7.752], Nice: ['FR', 43.71, 7.262], Grenoble: ['FR', 45.188, 5.724],
  Brussels: ['BE', 50.85, 4.352], Antwerp: ['BE', 51.219, 4.402], Ghent: ['BE', 51.054, 3.717], Liège: ['BE', 50.633, 5.567], Charleroi: ['BE', 50.411, 4.445],
  Amsterdam: ['NL', 52.368, 4.904], Rotterdam: ['NL', 51.924, 4.478], Utrecht: ['NL', 52.091, 5.122], Eindhoven: ['NL', 51.442, 5.47], 'The Hague': ['NL', 52.07, 4.3],
  Berlin: ['DE', 52.52, 13.405], Hamburg: ['DE', 53.551, 9.994], Munich: ['DE', 48.137, 11.575], Cologne: ['DE', 50.938, 6.96], Frankfurt: ['DE', 50.111, 8.682],
  Luxembourg: ['LU', 49.611, 6.13]
} as const satisfies Record<string, readonly [string, number, number]>
export type City = keyof typeof CITIES
export const CITY_NAMES = Object.keys(CITIES) as [City, ...City[]]
export const COUNTRIES = ['FR', 'BE', 'NL', 'DE', 'LU'] as const
export type Country = (typeof COUNTRIES)[number]
export const countryOf = (city: City): Country => CITIES[city][0]

export function distanceKm(a: City, b: City) {
  const [, latA, lonA] = CITIES[a], [, latB, lonB] = CITIES[b], rad = Math.PI / 180
  const h = Math.sin(((latB - latA) * rad) / 2) ** 2 + Math.cos(latA * rad) * Math.cos(latB * rad) * Math.sin(((lonB - lonA) * rad) / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)))
}

/** Pay is stored per hour. A month is counted as 152 hours (35 hours a week). */
export const HOURS_PER_MONTH = 152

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
