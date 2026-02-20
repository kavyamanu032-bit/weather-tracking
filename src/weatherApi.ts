const API_KEY = import.meta.env.VITE_WEATHER_API_KEY as string | undefined
const BASE_URL =
  (import.meta.env.VITE_WEATHER_API_BASE_URL as string | undefined) ??
  'https://api.openweathermap.org/data/2.5'

if (!API_KEY) {
  // eslint-disable-next-line no-console
  console.warn(
    'VITE_WEATHER_API_KEY is not set. Configure it in a .env file before using the app.',
  )
}

type WeatherCondition = {
  text: string
  icon: string
}

export type CurrentWeatherResponse = {
  location: {
    name: string
    region: string
    country: string
    localtime: string
  }
  current: {
    temp_c: number
    feelslike_c: number
    humidity: number
    wind_kph: number
    wind_dir: string
    uv: number
    condition: WeatherCondition
  }
}

export type HistoryWeatherResponse = {
  forecast: {
    forecastday: Array<{
      date: string
      day: {
        maxtemp_c: number
        mintemp_c: number
        avgtemp_c: number
        avghumidity: number
        daily_chance_of_rain?: number
        condition: WeatherCondition
      }
      hour: Array<{
        time: string
        temp_c: number
        humidity: number
        condition: WeatherCondition
      }>
    }>
  }
}

export type ForecastResponse = {
  forecast: {
    forecastday: Array<{
      date: string
      day: {
        maxtemp_c: number
        mintemp_c: number
        avgtemp_c: number
        daily_chance_of_rain?: number
        condition: WeatherCondition
      }
    }>
  }
}

export type AstronomyResponse = {
  astronomy: {
    astro: {
      sunrise: string
      sunset: string
      moonrise: string
      moonset: string
      moon_phase: string
    }
  }
}

export type TimeZoneResponse = {
  location: {
    name: string
    region: string
    country: string
    tz_id: string
    localtime: string
  }
}

type OpenWeatherError = {
  cod?: number | string
  message?: string
}

function ensureIconUrlFromCode(code: string | undefined): string {
  if (!code) return ''
  return `https://openweathermap.org/img/wn/${code}@2x.png`
}

function degToCompass(deg: number | undefined): string {
  if (deg == null || Number.isNaN(deg)) return 'N/A'
  const directions = [
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW',
  ]
  const index = Math.round(deg / 22.5) % 16
  return directions[index]
}

function formatUnixToLocal(unixSeconds: number, timezoneOffsetSeconds: number) {
  const ms = (unixSeconds + timezoneOffsetSeconds) * 1000
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatHourLabel(unixSeconds: number, timezoneOffsetSeconds: number) {
  const ms = (unixSeconds + timezoneOffsetSeconds) * 1000
  return new Date(ms).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatUtcOffset(offsetSeconds: number): string {
  const sign = offsetSeconds >= 0 ? '+' : '-'
  const abs = Math.abs(offsetSeconds)
  const hours = Math.floor(abs / 3600)
  const minutes = Math.floor((abs % 3600) / 60)
  const hh = String(hours).padStart(2, '0')
  const mm = String(minutes).padStart(2, '0')
  return `UTC${sign}${hh}:${mm}`
}

async function callOpenWeather<T>(
  path: string,
  params: Record<string, string | number>,
): Promise<T> {
  if (!API_KEY) {
    throw new Error(
      'Missing API key. Please set VITE_WEATHER_API_KEY in your .env file.',
    )
  }

  const url = new URL(`${BASE_URL}${path}`)
  url.searchParams.set('appid', API_KEY)

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value))
  }

  const response = await fetch(url.toString())
  const text = await response.text()

  if (!response.ok) {
    throw new Error(
      `Weather API error: ${response.status} ${text || response.statusText}`,
    )
  }

  let data: unknown
  try {
    data = text ? (JSON.parse(text) as unknown) : ({} as unknown)
  } catch {
    throw new Error('Weather API error: Invalid JSON response from server.')
  }

  const maybeError = data as OpenWeatherError
  if (
    maybeError &&
    maybeError.cod != null &&
    maybeError.cod !== 200 &&
    maybeError.cod !== '200'
  ) {
    throw new Error(
      `Weather API error: ${maybeError.cod} ${
        maybeError.message ?? 'Unknown error'
      }`,
    )
  }

  return data as T
}

export async function getCurrentWeather(
  query: string,
): Promise<CurrentWeatherResponse> {
  type ApiResponse = {
    name: string
    dt: number
    timezone: number
    sys: {
      country?: string
      sunrise?: number
      sunset?: number
    }
    main: {
      temp: number
      feels_like: number
      humidity: number
    }
    wind: {
      speed: number
      deg?: number
    }
    weather: Array<{
      description: string
      icon: string
    }>
  }

  const data = await callOpenWeather<ApiResponse>('/weather', {
    q: query,
    units: 'metric',
  })

  const primary = data.weather[0]

  return {
    location: {
      name: data.name,
      region: '',
      country: data.sys.country ?? '',
      localtime: formatUnixToLocal(data.dt, data.timezone),
    },
    current: {
      temp_c: data.main.temp,
      feelslike_c: data.main.feels_like,
      humidity: data.main.humidity,
      wind_kph: data.wind.speed * 3.6,
      wind_dir: degToCompass(data.wind.deg),
      uv: 0,
      condition: {
        text: primary?.description ?? 'Unknown',
        icon: ensureIconUrlFromCode(primary?.icon),
      },
    },
  }
}

export async function getForecast(
  query: string,
  days: number,
): Promise<ForecastResponse> {
  type ApiResponse = {
    city: {
      timezone: number
    }
    list: Array<{
      dt: number
      main: {
        temp: number
        temp_min: number
        temp_max: number
      }
      pop?: number
      weather: Array<{
        description: string
        icon: string
      }>
    }>
  }

  const data = await callOpenWeather<ApiResponse>('/forecast', {
    q: query,
    units: 'metric',
  })

  const groups = new Map<
    string,
    {
      temps: number[]
      minTemps: number[]
      maxTemps: number[]
      pops: number[]
      condition: WeatherCondition | null
    }
  >()

  for (const entry of data.list) {
    const localDate = new Date(
      (entry.dt + data.city.timezone) * 1000,
    )
      .toISOString()
      .slice(0, 10)

    let group = groups.get(localDate)
    if (!group) {
      group = {
        temps: [],
        minTemps: [],
        maxTemps: [],
        pops: [],
        condition: null,
      }
      groups.set(localDate, group)
    }

    group.temps.push(entry.main.temp)
    group.minTemps.push(entry.main.temp_min)
    group.maxTemps.push(entry.main.temp_max)
    if (typeof entry.pop === 'number') {
      group.pops.push(entry.pop)
    }

    if (!group.condition) {
      const w = entry.weather[0]
      group.condition = {
        text: w?.description ?? 'Forecast',
        icon: ensureIconUrlFromCode(w?.icon),
      }
    }
  }

  const dates = Array.from(groups.keys()).sort()

  return {
    forecast: {
      forecastday: dates.slice(0, days).map((date) => {
        const g = groups.get(date)!
        const avgTemp =
          g.temps.reduce((sum, t) => sum + t, 0) / g.temps.length

        const maxTemp = Math.max(...g.maxTemps)
        const minTemp = Math.min(...g.minTemps)

        const rainChance =
          g.pops.length > 0
            ? Math.round(Math.max(...g.pops) * 100)
            : undefined

        return {
          date,
          day: {
            maxtemp_c: maxTemp,
            mintemp_c: minTemp,
            avgtemp_c: avgTemp,
            daily_chance_of_rain: rainChance,
            condition: g.condition ?? {
              text: 'Forecast',
              icon: '',
            },
          },
        }
      }),
    },
  }
}

export async function getHistoryWeather(
  query: string,
  date: string,
): Promise<HistoryWeatherResponse> {
  type ApiResponse = {
    city: {
      timezone: number
    }
    list: Array<{
      dt: number
      main: {
        temp: number
        humidity: number
        temp_min: number
        temp_max: number
      }
      pop?: number
      weather: Array<{
        description: string
        icon: string
      }>
    }>
  }

  const data = await callOpenWeather<ApiResponse>('/forecast', {
    q: query,
    units: 'metric',
  })

  const entriesForDate = data.list.filter((entry) => {
    const localDate = new Date(
      (entry.dt + data.city.timezone) * 1000,
    )
      .toISOString()
      .slice(0, 10)
    return localDate === date
  })

  if (entriesForDate.length === 0) {
    throw new Error(
      'Historical data for this exact date is not available on the free OpenWeatherMap forecast API. Try a date within the next 5 days.',
    )
  }

  const temps = entriesForDate.map((e) => e.main.temp)
  const humidities = entriesForDate.map((e) => e.main.humidity)
  const minTemps = entriesForDate.map((e) => e.main.temp_min)
  const maxTemps = entriesForDate.map((e) => e.main.temp_max)

  const avgTemp =
    temps.reduce((sum, t) => sum + t, 0) / temps.length
  const maxTemp = Math.max(...maxTemps)
  const minTemp = Math.min(...minTemps)
  const avgHumidity =
    humidities.reduce((sum, h) => sum + h, 0) / humidities.length

  const first = entriesForDate[0]
  const condition: WeatherCondition = {
    text: first.weather[0]?.description ?? 'Summary',
    icon: ensureIconUrlFromCode(first.weather[0]?.icon),
  }

  const rainChance =
    entriesForDate.some((e) => typeof e.pop === 'number') ?
      Math.round(
        Math.max(
          ...entriesForDate
            .filter((e) => typeof e.pop === 'number')
            .map((e) => e.pop as number),
        ) * 100,
      ) :
      undefined

  return {
    forecast: {
      forecastday: [
        {
          date,
          day: {
            maxtemp_c: maxTemp,
            mintemp_c: minTemp,
            avgtemp_c: avgTemp,
            avghumidity: avgHumidity,
            daily_chance_of_rain: rainChance,
            condition,
          },
          hour: entriesForDate.map((entry) => ({
            time: formatHourLabel(
              entry.dt,
              data.city.timezone,
            ),
            temp_c: entry.main.temp,
            humidity: entry.main.humidity,
            condition: {
              text: entry.weather[0]?.description ?? 'Hourly',
              icon: ensureIconUrlFromCode(
                entry.weather[0]?.icon,
              ),
            },
          })),
        },
      ],
    },
  }
}

export async function getAstronomy(
  query: string,
  _date: string,
): Promise<AstronomyResponse> {
  type ApiResponse = {
    dt: number
    timezone: number
    sys: {
      sunrise?: number
      sunset?: number
    }
  }

  const data = await callOpenWeather<ApiResponse>('/weather', {
    q: query,
    units: 'metric',
  })

  const sunrise =
    data.sys.sunrise ?? data.dt
  const sunset =
    data.sys.sunset ?? data.dt

  return {
    astronomy: {
      astro: {
        sunrise: formatUnixToLocal(
          sunrise,
          data.timezone,
        ),
        sunset: formatUnixToLocal(
          sunset,
          data.timezone,
        ),
        moonrise: 'N/A on OpenWeatherMap free API',
        moonset: 'N/A on OpenWeatherMap free API',
        moon_phase: 'N/A on OpenWeatherMap free API',
      },
    },
  }
}

export async function getTimeZone(
  query: string,
): Promise<TimeZoneResponse> {
  type ApiResponse = {
    name: string
    dt: number
    timezone: number
    sys: {
      country?: string
    }
  }

  const data = await callOpenWeather<ApiResponse>('/weather', {
    q: query,
    units: 'metric',
  })

  return {
    location: {
      name: data.name,
      region: '',
      country: data.sys.country ?? '',
      tz_id: formatUtcOffset(data.timezone),
      localtime: formatUnixToLocal(data.dt, data.timezone),
    },
  }
}

