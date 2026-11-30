'use client'

// One line of weather for a day, e.g. "🌦️ Showers · High 52°F · Low 44°F · Boston".
// Used on the Day view and the Outfit Planner. Shows nothing while loading,
// if the weather can't load, or for days too far ahead to have a forecast.

import { describeWeather, useWeather } from '@/lib/weather'

export default function WeatherLine({ date, className = '' }: { date: string; className?: string }) {
  const weather = useWeather()
  const forecast = weather?.days[date]
  if (!weather || !forecast) return null

  const { icon, text } = describeWeather(forecast.code)
  return (
    <p className={`text-sm text-stone-600 ${className}`}>
      <span aria-hidden>{icon}</span> {text} · High {forecast.high}
      {weather.unit} · Low {forecast.low}
      {weather.unit}
      <span className="text-stone-400"> · {weather.place}</span>
    </p>
  )
}
