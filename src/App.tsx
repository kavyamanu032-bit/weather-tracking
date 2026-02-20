import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import './App.css'
import {
  type AstronomyResponse,
  type CurrentWeatherResponse,
  type ForecastResponse,
  type HistoryWeatherResponse,
  type TimeZoneResponse,
  getAstronomy,
  getCurrentWeather,
  getForecast,
  getHistoryWeather,
  getTimeZone,
} from './weatherApi'

type TabId = 'current' | 'history' | 'extras'

type HistorySummary = {
  id: number
  query: string
  date: string
  avgTempC: number
  minTempC: number
  maxTempC: number
  avgHumidity: number
  rainChance?: number
  condition: {
    text: string
    icon: string
  }
}

function formatDateInput(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function ensureIconUrl(icon: string): string {
  if (icon.startsWith('http')) return icon
  if (icon.startsWith('//')) return `https:${icon}`
  return icon
}

function App() {
  const [query, setQuery] = useState('London')
  const [date, setDate] = useState<string>(() => formatDateInput(new Date()))
  const [activeTab, setActiveTab] = useState<TabId>('current')
  const [now, setNow] = useState<string>(
    new Date().toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  )

  const [currentData, setCurrentData] = useState<CurrentWeatherResponse | null>(
    null,
  )
  const [historyData, setHistoryData] = useState<HistoryWeatherResponse | null>(
    null,
  )
  const [forecastData, setForecastData] = useState<ForecastResponse | null>(
    null,
  )
  const [astronomyData, setAstronomyData] = useState<AstronomyResponse | null>(
    null,
  )
  const [timeZoneData, setTimeZoneData] = useState<TimeZoneResponse | null>(
    null,
  )

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [historySummaries, setHistorySummaries] = useState<HistorySummary[]>([])

  async function fetchAll(e?: FormEvent) {
    e?.preventDefault()
    if (!query.trim()) {
      setError('Please enter a city or location.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const [current, forecast, tz, history, astro] = await Promise.all([
        getCurrentWeather(query),
        getForecast(query, 3),
        getTimeZone(query),
        getHistoryWeather(query, date),
        getAstronomy(query, date),
      ])

      setCurrentData(current)
      setForecastData(forecast)
      setTimeZoneData(tz)
      setHistoryData(history)
      setAstronomyData(astro)

      const day = history.forecast.forecastday[0]
      if (day) {
        const summary: HistorySummary = {
          id: Date.now(),
          query,
          date: day.date,
          avgTempC: day.day.avgtemp_c,
          minTempC: day.day.mintemp_c,
          maxTempC: day.day.maxtemp_c,
          avgHumidity: day.day.avghumidity,
          rainChance: day.day.daily_chance_of_rain,
          condition: {
            text: day.day.condition.text,
            icon: day.day.condition.icon,
          },
        }
        setHistorySummaries((prev) => {
          // Avoid duplicating exact same query+date entries
          const withoutDuplicate = prev.filter(
            (entry) => !(entry.query === summary.query && entry.date === summary.date),
          )
          return [summary, ...withoutDuplicate]
        })
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to fetch weather data.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Load default data once when the app starts
    void fetchAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(
        new Date().toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      )
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  const todayHistory =
    historyData?.forecast.forecastday && historyData.forecast.forecastday[0]

  return (
    <div className="app-root">
      <main className="app-shell">
        <header className="app-header">
          <div>
            <h1 className="app-title">Weather Dashboard</h1>
            <p className="app-subtitle">
              View current conditions, history, and more using the Weather API.
            </p>
          </div>
          <div className="app-clock">
            <span className="clock-label">Your time</span>
            <span className="clock-value">{now}</span>
          </div>
        </header>

        <section className="search-panel">
          <form className="search-form" onSubmit={fetchAll}>
            <div className="search-field-group">
              <label className="field-label">
                Location
                <input
                  className="text-input"
                  type="text"
                  placeholder="City, postcode, or coordinates"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <label className="field-label">
                Date (for history & astronomy)
                <input
                  className="text-input"
                  type="date"
                  value={date}
                  max={formatDateInput(new Date())}
                  onChange={(event) => setDate(event.target.value)}
                />
              </label>
            </div>
            <button className="primary-button" type="submit" disabled={loading}>
              {loading ? 'Loading…' : 'Fetch Weather'}
            </button>
          </form>
          <p className="helper-text">
            The app uses your API key via{' '}
            <code>VITE_WEATHER_API_KEY</code> to access the Weather API.
          </p>
        </section>

        <nav className="tabs">
          <button
            type="button"
            className="tab"
            data-active={activeTab === 'current' || undefined}
            onClick={() => setActiveTab('current')}
          >
            Current weather
          </button>
          <button
            type="button"
            className="tab"
            data-active={activeTab === 'history' || undefined}
            onClick={() => setActiveTab('history')}
          >
            Weather history
          </button>
          <button
            type="button"
            className="tab"
            data-active={activeTab === 'extras' || undefined}
            onClick={() => setActiveTab('extras')}
          >
            Forecast & extras
          </button>
        </nav>

        {error && <div className="error-banner">{error}</div>}

        <section className="tab-content">
          {activeTab === 'current' && (
            <div className="grid">
              {currentData ? (
                <article className="card accent">
                  <header className="card-header">
                    <div>
                      <h2 className="card-title">
                        {currentData.location.name},{' '}
                        {currentData.location.country}
                      </h2>
                      <p className="card-subtitle">
                        Local time: {currentData.location.localtime}
                      </p>
                    </div>
                    <div className="temp-display">
                      <span className="temp-main">
                        {Math.round(currentData.current.temp_c)}°C
                      </span>
                      <span className="temp-feels">
                        Feels like {Math.round(currentData.current.feelslike_c)}
                        °C
                      </span>
                    </div>
                  </header>
                  <div className="current-body">
                    <div className="condition">
                      <img
                        src={ensureIconUrl(currentData.current.condition.icon)}
                        alt={currentData.current.condition.text}
                        className="condition-icon"
                      />
                      <p className="condition-text">
                        {currentData.current.condition.text}
                      </p>
                    </div>
                    <dl className="stats-grid">
                      <div>
                        <dt>Humidity</dt>
                        <dd>{currentData.current.humidity}%</dd>
                      </div>
                      <div>
                        <dt>Wind</dt>
                        <dd>
                          {currentData.current.wind_kph} km/h{' '}
                          {currentData.current.wind_dir}
                        </dd>
                      </div>
                      <div>
                        <dt>UV index</dt>
                        <dd>{currentData.current.uv}</dd>
                      </div>
                    </dl>
                  </div>
                </article>
              ) : (
                <p className="placeholder">
                  Search for a location to see the current weather.
                </p>
              )}

              {forecastData && (
                <article className="card">
                  <h3 className="card-title">3-day forecast</h3>
                  <div className="forecast-grid">
                    {forecastData.forecast.forecastday.map((day) => (
                      <div key={day.date} className="forecast-item">
                        <p className="forecast-date">{day.date}</p>
                        <img
                          src={ensureIconUrl(day.day.condition.icon)}
                          alt={day.day.condition.text}
                          className="forecast-icon"
                        />
                        <p className="forecast-condition">
                          {day.day.condition.text}
                        </p>
                        <p className="forecast-temp">
                          {Math.round(day.day.mintemp_c)}°C –{' '}
                          {Math.round(day.day.maxtemp_c)}°C
                        </p>
                        {day.day.daily_chance_of_rain && (
                          <p className="forecast-meta">
                            Rain chance: {day.day.daily_chance_of_rain}%
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div className="grid">
              {todayHistory ? (
                <>
                  <article className="card accent">
                    <header className="card-header">
                      <div>
                        <h2 className="card-title">
                          {todayHistory.date} in {query}
                        </h2>
                        <p className="card-subtitle">
                          Historical daily summary from the Weather API.
                        </p>
                      </div>
                      <div className="temp-display">
                        <span className="temp-main">
                          {Math.round(todayHistory.day.avgtemp_c)}°C
                        </span>
                        <span className="temp-feels">
                          {Math.round(todayHistory.day.mintemp_c)}°C –{' '}
                          {Math.round(todayHistory.day.maxtemp_c)}°C
                        </span>
                      </div>
                    </header>
                    <div className="current-body">
                      <div className="condition">
                        <img
                          src={ensureIconUrl(todayHistory.day.condition.icon)}
                          alt={todayHistory.day.condition.text}
                          className="condition-icon"
                        />
                        <p className="condition-text">
                          {todayHistory.day.condition.text}
                        </p>
                      </div>
                      <dl className="stats-grid">
                        <div>
                          <dt>Average humidity</dt>
                          <dd>{todayHistory.day.avghumidity}%</dd>
                        </div>
                        {todayHistory.day.daily_chance_of_rain && (
                          <div>
                            <dt>Rain chance</dt>
                            <dd>{todayHistory.day.daily_chance_of_rain}%</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </article>

                  <article className="card">
                    <h3 className="card-title">Hourly breakdown</h3>
                    <div className="hourly-list">
                      {todayHistory.hour.slice(0, 12).map((hour) => (
                        <div key={hour.time} className="hour-row">
                          <div className="hour-main">
                            <p className="hour-time">
                              {hour.time.split(' ')[1] ?? hour.time}
                            </p>
                            <p className="hour-temp">
                              {Math.round(hour.temp_c)}°C
                            </p>
                          </div>
                          <div className="hour-meta">
                            <span>{hour.humidity}% humidity</span>
                            <span>{hour.condition.text}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>

                  {historySummaries.length > 0 && (
                    <article className="card">
                      <h3 className="card-title">All fetched history</h3>
                      <p className="card-subtitle">
                        Every time you click &ldquo;Fetch Weather&rdquo;, the
                        daily summary is saved here.
                      </p>
                      <div className="history-list">
                        {historySummaries.map((entry) => (
                          <div key={entry.id} className="history-row">
                            <div className="history-main">
                              <p className="history-title">
                                {entry.date} &mdash; {entry.query}
                              </p>
                              <p className="history-temps">
                                {Math.round(entry.minTempC)}°C –{' '}
                                {Math.round(entry.maxTempC)}°C (avg{' '}
                                {Math.round(entry.avgTempC)}°C)
                              </p>
                            </div>
                            <div className="history-meta">
                              <div className="history-condition">
                                <img
                                  src={ensureIconUrl(entry.condition.icon)}
                                  alt={entry.condition.text}
                                  className="history-icon"
                                />
                                <span>{entry.condition.text}</span>
                              </div>
                              <div className="history-stats">
                                <span>{Math.round(entry.avgHumidity)}% avg humidity</span>
                                {typeof entry.rainChance === 'number' && (
                                  <span>Rain chance: {entry.rainChance}%</span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </article>
                  )}
                </>
              ) : (
                <p className="placeholder">
                  Choose a date and fetch weather to view historical data.
                </p>
              )}
            </div>
          )}

          {activeTab === 'extras' && (
            <div className="grid">
              {astronomyData ? (
                <article className="card accent">
                  <h2 className="card-title">Astronomy</h2>
                  <p className="card-subtitle">
                    Sunrise, sunset, and moon details for {date}.
                  </p>
                  <dl className="stats-grid">
                    <div>
                      <dt>Sunrise</dt>
                      <dd>{astronomyData.astronomy.astro.sunrise}</dd>
                    </div>
                    <div>
                      <dt>Sunset</dt>
                      <dd>{astronomyData.astronomy.astro.sunset}</dd>
                    </div>
                    <div>
                      <dt>Moonrise</dt>
                      <dd>{astronomyData.astronomy.astro.moonrise}</dd>
                    </div>
                    <div>
                      <dt>Moonset</dt>
                      <dd>{astronomyData.astronomy.astro.moonset}</dd>
                    </div>
                    <div>
                      <dt>Moon phase</dt>
                      <dd>{astronomyData.astronomy.astro.moon_phase}</dd>
                    </div>
                  </dl>
                </article>
              ) : (
                <p className="placeholder">
                  Fetch weather data to see astronomy details for your date.
                </p>
              )}

              {timeZoneData && (
                <article className="card">
                  <h2 className="card-title">Location & timezone</h2>
                  <dl className="stats-grid">
                    <div>
                      <dt>Location</dt>
                      <dd>
                        {timeZoneData.location.name},{' '}
                        {timeZoneData.location.region},{' '}
                        {timeZoneData.location.country}
                      </dd>
                    </div>
                    <div>
                      <dt>Timezone</dt>
                      <dd>{timeZoneData.location.tz_id}</dd>
                    </div>
                    <div>
                      <dt>Local time</dt>
                      <dd>{timeZoneData.location.localtime}</dd>
                    </div>
                  </dl>
                </article>
              )}

              {!astronomyData && !timeZoneData && (
                <p className="placeholder">
                  Use the search panel to load forecast, astronomy, and timezone
                  data for any supported location.
                </p>
              )}
            </div>
          )}
        </section>

        <footer className="app-footer">
          <p>
            Built with React, Vite, and the Weather API. Remember to configure
            your <code>VITE_WEATHER_API_KEY</code> before using the app in
            production.
          </p>
        </footer>
      </main>
    </div>
  )
}

export default App
