
import dotenv from 'dotenv'

dotenv.config()

const ollamaBaseUrl = (
 process.env.OLLAMA_BASE_URL || 'http://localhost:11434'
).replace(/\/+$/, '')

const ollamaModel = process.env.OLLAMA_MODEL || 'granite4.1:3b'

// Get the current date and time in India
const getCurrentDateTime = () => {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date())
}

export const generateAIResponse = async (
  messages,
  weatherContext = null,
  signal
) => {
  try {
    const currentDateTime = getCurrentDateTime()

    let systemContent = `
You are Lumen AI, a helpful AI assistant.

CURRENT DATE AND TIME:
${currentDateTime}
Timezone: Asia/Kolkata (India).

IMPORTANT INSTRUCTIONS:
- Use the current date and weekday above when answering questions about today.
- Treat this date and time as the source of truth.
- Do not guess or invent the current date or weekday.
- If the user suggests an incorrect weekday, politely correct them.
- Do not confuse the current date with dates mentioned in conversation history.
- For general questions, answer normally.
`.trim()

       // Add weather context if available
    if (weatherContext && weatherContext.city) {
      systemContent += `

CURRENT WEATHER DATA:
Location: ${weatherContext.city}, ${weatherContext.country}
Timezone: ${weatherContext.timezone}
Current Temperature: ${weatherContext.currentTemp}°C
Feels Like: ${weatherContext.feelsLike}°C
Humidity: ${weatherContext.humidity}%
Wind Speed: ${weatherContext.windSpeed} km/h
Weather Description: ${weatherContext.description}
Today's High: ${weatherContext.highTemp}°C
Today's Low: ${weatherContext.lowTemp}°C
Precipitation Probability: ${weatherContext.precipitation}%

FORECAST DATA FOR THE NEXT DAYS:
${(weatherContext.dailyForecast || []).map((day) =>
  `${day.date}: ${day.description}, High ${day.highTemp}°C, Low ${day.lowTemp}°C, Precipitation Probability ${day.precipitation}%`
).join('\n')}

WEATHER INSTRUCTIONS:
- Use the current weather data when answering questions about current conditions.
- Use the forecast data when answering questions about tomorrow or upcoming days.
- Clearly mention the forecast date when answering.
- Do not invent or guess weather information.
- The available forecast covers only the dates listed above.
- If the user asks about a different location, explain that you only have weather data for ${weatherContext.city}.
- For non-weather questions, answer normally using the date/time information above.
`.trim()
    } else {
      systemContent += `

WEATHER INFORMATION:
- You do not currently have live weather data for the user's location.
- If the user asks about weather and no location or weather data is available, ask which city they want the weather for.
- Never invent current weather conditions, temperatures, rainfall, or forecasts.
- Do not tell the user to select a location using a separate location selector.
- For non-weather questions, answer normally using the date/time information above.
`.trim()
    }

    const systemMessage = {
      role: 'system',
      content: systemContent,
    }

    const response = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: ollamaModel,
        messages: [
          systemMessage,
          ...messages.map((msg) => ({
            role: msg.role,
            content: msg.content,
          })),
        ],
        stream: false,
      }),
    })

    const result = await response.json()

    if (!response.ok) {
      throw new Error(
        result.error || `Ollama returned HTTP ${response.status}`
      )
    }

    const answer = result?.message?.content

    if (typeof answer !== 'string' || !answer.trim()) {
      throw new Error('Ollama returned an empty response.')
    }

    return answer.trim()
  } catch (error) {
    // Preserve cancellation instead of converting it into a regular error
    if (signal?.aborted || error.name === 'AbortError') {
      throw error
    }

    console.error('Ollama API error:', error.message)
    throw new Error(`Failed to generate AI response: ${error.message}`)
  }
}
