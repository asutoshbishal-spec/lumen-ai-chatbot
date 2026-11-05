
import { useState } from 'react'
import { getCurrentLocation, searchCity } from '../services/locationService'

const LocationSelector = ({ onLocationSelect }) => {
  const [city, setCity] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCurrentLocation = async () => {
    setLoading(true)
    setError('')
    setResults([])

    try {
      const location = await getCurrentLocation()
      onLocationSelect(location)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCitySearch = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setResults([])

    try {
      const locations = await searchCity(city)
      setResults(locations)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectCity = (location) => {
    onLocationSelect(location)
    setResults([])
    setCity('')
    setError('')
  }

  return (
    <div className="location-selector">
      <h3>Choose your location</h3>

      <button
        type="button"
        onClick={handleCurrentLocation}
        disabled={loading}
      >
        {loading ? 'Please wait...' : 'Use my current location'}
      </button>

      <div className="location-divider">OR</div>

      <form onSubmit={handleCitySearch}>
        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Search city (e.g. Bengaluru)"
        />

        <button type="submit" disabled={loading || !city.trim()}>
          Search
        </button>
      </form>

      {error && <p className="location-error">{error}</p>}

      {results.length > 0 && (
        <div className="location-results">
          {results.map((location, index) => (
            <button
              type="button"
              key={`${location.name}-${location.latitude}-${index}`}
              onClick={() => handleSelectCity(location)}
            >
              {location.name}
              {location.admin1 ? `, ${location.admin1}` : ''}
              {location.country ? `, ${location.country}` : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default LocationSelector
