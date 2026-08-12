import React from 'react'
import './SetupModal.css'

export function SetupModal({ 
  timeControl, 
  setTimeControl, 
  increment, 
  setIncrement, 
  isAiVsAi, 
  setIsAiVsAi, 
  onStartMatch 
}) {
  const timePresets = [
    { label: '1 min (Bullet)', time: 60, inc: 0 },
    { label: '3 min (Blitz)', time: 180, inc: 0 },
    { label: '3 | 2 (Blitz)', time: 180, inc: 2 },
    { label: '5 min (Blitz)', time: 300, inc: 0 },
    { label: '10 min (Rapid)', time: 600, inc: 0 },
  ]

  return (
    <div className="setup-modal-overlay">
      <div className="setup-modal-card">
        <h2>Match Settings</h2>

        {/* Preset Time Controls */}
        <div className="setting-group">
          <label>Time Control Presets</label>
          <div className="preset-buttons">
            {timePresets.map((preset, idx) => (
              <button
                key={idx}
                className={`preset-btn ${timeControl === preset.time && increment === preset.inc ? 'active' : ''}`}
                onClick={() => {
                  setTimeControl(preset.time)
                  setIncrement(preset.inc)
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Time Input */}
        <div className="setting-row">
          <div className="setting-field">
            <label>Minutes Per Side</label>
            <input
              type="number"
              min="1"
              max="60"
              value={timeControl / 60}
              onChange={(e) => setTimeControl(Math.max(1, Number(e.target.value)) * 60)}
            />
          </div>

          <div className="setting-field">
            <label>Increment (sec)</label>
            <input
              type="number"
              min="0"
              max="30"
              value={increment}
              onChange={(e) => setIncrement(Math.max(0, Number(e.target.value)))}
            />
          </div>
        </div>

        {/* AI Mode Toggle */}
        <div className="setting-group checkbox-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={isAiVsAi}
              onChange={(e) => setIsAiVsAi(e.target.checked)}
            />
            Enable AI vs AI Mode
          </label>
        </div>

        {/* Start Match CTA */}
        <button className="start-match-btn" onClick={onStartMatch}>
          Start Match
        </button>
      </div>
    </div>
  )
}