// Daily weather for the calendar and Day view, from Open-Meteo
// (https://open-meteo.com: free, no API key). Runs in the browser only.
//
// Uses the browser's location if you allow it, otherwise FALLBACK. The city
// name for your location comes from BigDataCloud's free reverse-geocoding
// endpoint for browsers (also no key). One
// request covers last week to about two weeks ahead, and the answer is kept
// for an hour, so flipping between weeks and days doesn't re-ask.

import { useEffect, useState } from 'react'

// Used when location is blocked or unavailable. Change it to your own city.
const FALLBACK = { name: 'New York', latitude: 40.71, longitude: -74.01 }

const ONE_HOUR = 60 * 60 * 1000

export type DayWeather = { high: number; low: number; code: number }

export type Weather = {
  unit: '°F' | '°C'
  place: string // the city you're in, the fallback city, or "your location"
  usingFallback: boolean // true when location was blocked or unavailable
  days: Record<string, DayWeather> // keyed by 'YYYY-MM-DD'
}

// Countries that use Fahrenheit; everywhere else gets Celsius.
function usesFahrenheit(): boolean {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region
    return ['US', 'LR', 'MM', 'BS', 'BZ', 'KY', 'PW', 'FM', 'MH'].includes(region ?? '')
  } catch {
    return false
  }
}

function getLocation(): Promise<{ latitude: number; longitude: number } | null> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null), // blocked, or no fix: use the fallback
      // A rough, recent position is fine for weather
      { enableHighAccuracy: false, timeout: 8000, maximumAge: ONE_HOUR }
    )
  })
}

// Coordinates -> a city name, e.g. "New York City". null if the lookup fails.
async function cityName(latitude: string, longitude: string): Promise<string | null> {
  try {
    const params = new URLSearchParams({ latitude, longitude, localityLanguage: 'en' })
    const res = await fetch(`https://api-bdc.io/data/reverse-geocode-client?${params}`)
    if (!res.ok) return null
    const body: { city?: string; locality?: string } = await res.json()
    return body.city || body.locality || null
  } catch {
    return null
  }
}

type OpenMeteoDaily = {
  daily?: {
    time: string[]
    temperature_2m_max: (number | null)[]
    temperature_2m_min: (number | null)[]
    weather_code: (number | null)[]
  }
}

async function loadWeather(): Promise<Weather> {
  const here = await getLocation()
  const spot = here ?? FALLBACK
  const fahrenheit = usesFahrenheit()

  // Rounded to ~1 km: plenty for a forecast, and less precise to share
  const latitude = spot.latitude.toFixed(2)
  const longitude = spot.longitude.toFixed(2)

  const params = new URLSearchParams({
    latitude,
    longitude,
    daily: 'temperature_2m_max,temperature_2m_min,weather_code',
    temperature_unit: fahrenheit ? 'fahrenheit' : 'celsius',
    timezone: 'auto', // dates in that place's own time zone
    past_days: '7',
    forecast_days: '16', // the most Open-Meteo offers
  })
  // Ask for the weather and the city name at the same time
  const [res, city] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${params}`),
    here ? cityName(latitude, longitude) : null,
  ])
  if (!res.ok) throw new Error(`Open-Meteo failed: ${res.status}`)
  const body: OpenMeteoDaily = await res.json()

  const days: Record<string, DayWeather> = {}
  const daily = body.daily
  daily?.time.forEach((date, i) => {
    const high = daily.temperature_2m_max[i]
    const low = daily.temperature_2m_min[i]
    const code = daily.weather_code[i]
    if (high !== null && low !== null && code !== null) {
      days[date] = { high: Math.round(high), low: Math.round(low), code }
    }
  })

  return {
    unit: fahrenheit ? '°F' : '°C',
    place: here ? (city ?? 'your location') : FALLBACK.name,
    usingFallback: !here,
    days,
  }
}

// Shared by every component on the page, and reused for an hour.
let cache: { at: number; weather: Promise<Weather> } | null = null

function getWeather(): Promise<Weather> {
  if (!cache || Date.now() - cache.at > ONE_HOUR) {
    const weather = loadWeather()
    cache = { at: Date.now(), weather }
    weather.catch(() => {
      cache = null // try again next time instead of remembering the failure
    })
  }
  return cache.weather
}

// For components: null while loading or if the weather couldn't be loaded.
// (Weather is a nice extra, so a failure just means it doesn't show.)
export function useWeather(): Weather | null {
  const [weather, setWeather] = useState<Weather | null>(null)
  useEffect(() => {
    let ignore = false
    getWeather()
      .then((w) => {
        if (!ignore) setWeather(w)
      })
      .catch((e) => console.warn('Weather unavailable:', e))
    return () => {
      ignore = true
    }
  }, [])
  return weather
}

// WMO weather codes (what Open-Meteo returns) -> an icon and a short name.
export function describeWeather(code: number): { icon: string; text: string } {
  if (code === 0) return { icon: '☀️', text: 'Clear' }
  if (code <= 2) return { icon: '🌤️', text: 'Partly cloudy' }
  if (code === 3) return { icon: '☁️', text: 'Cloudy' }
  if (code === 45 || code === 48) return { icon: '🌫️', text: 'Fog' }
  if (code >= 51 && code <= 57) return { icon: '🌦️', text: 'Drizzle' }
  if (code >= 61 && code <= 67) return { icon: '🌧️', text: 'Rain' }
  if (code >= 71 && code <= 77) return { icon: '❄️', text: 'Snow' }
  if (code >= 80 && code <= 82) return { icon: '🌦️', text: 'Showers' }
  if (code === 85 || code === 86) return { icon: '🌨️', text: 'Snow showers' }
  if (code >= 95) return { icon: '⛈️', text: 'Thunderstorms' }
  return { icon: '🌡️', text: 'Weather' }
}
