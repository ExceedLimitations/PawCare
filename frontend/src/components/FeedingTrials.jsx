import { useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { feedingTrials, octoberTrials, trialTooltip } from '../feedingTrials';

const trialsPerWeek = 7 * 4;

function TrialResult({ title, fields }) {
  return (
    <section className="trial-result">
      <h3>{title}</h3>
      {fields ? (
        <dl>
          {fields.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      ) : <p>No recorded result</p>}
    </section>
  );
}

export default function FeedingTrials({ options, simulated }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const trials = simulated ? octoberTrials : feedingTrials;
  const weekStart = Math.floor(selectedIndex / trialsPerWeek) * trialsPerWeek;
  const visibleTrials = trials.slice(weekStart, weekStart + trialsPerWeek);
  const trial = trials[selectedIndex];
  const { foodLevel, blockage, schedule } = trial;
  const barStyle = {
    borderRadius: 2,
    borderColor: '#0F172A',
    borderWidth: visibleTrials.map(row => row.number === trial.number ? 2 : 0),
  };
  const data = {
    labels: visibleTrials.map(row => [`#${row.number}`, row.date]),
    datasets: [
      { ...barStyle, label: 'Target weight', data: visibleTrials.map(row => row.target), backgroundColor: '#64748B' },
      { ...barStyle, label: 'Actual weight', data: visibleTrials.map(row => row.actual), backgroundColor: '#10B981' },
    ],
  };

  return (
    <>
      {trials.length > trialsPerWeek && (
        <label className="trial-picker">
          Date range
          <select value={weekStart} onChange={event => setSelectedIndex(Number(event.target.value))}>
            {trials.map((row, index) => index % trialsPerWeek === 0 && (
              <option key={index} value={index}>
                {row.date} – {trials[Math.min(index + trialsPerWeek, trials.length) - 1].date}
              </option>
            ))}
          </select>
        </label>
      )}
      <div style={{ height: '260px', position: 'relative' }}>
        <Bar
          data={data}
          options={{
            ...options,
            plugins: {
              ...options.plugins,
              tooltip: { ...options.plugins.tooltip, callbacks: trialTooltip(visibleTrials, simulated) },
            },
            interaction: { mode: 'index', intersect: false },
            onClick: (_, elements) => {
              if (elements.length) setSelectedIndex(weekStart + elements[0].index);
            },
          }}
          aria-label={`${simulated ? 'Simulated October' : 'November'} dispensing trials, ${visibleTrials[0].date} to ${visibleTrials.at(-1).date}. Select a trial below for its measurements.`}
        />
      </div>
      <label className="trial-picker">
        Trial results
        <select value={selectedIndex} onChange={event => setSelectedIndex(Number(event.target.value))}>
          {visibleTrials.map((row, index) => (
            <option key={row.number} value={weekStart + index}>Trial {row.number} · {row.date}, 2026</option>
          ))}
        </select>
      </label>
      <div className="trial-results" aria-label={`Results for trial ${trial.number}`}>
        <TrialResult title="Dispensed weight" fields={[
          ['Target', `${trial.target.toFixed(2)} g`],
          ['Actual', `${trial.actual.toFixed(2)} g`],
          ['Signed error', `${trial.error >= 0 ? '+' : ''}${trial.error.toFixed(2)} g`],
          ['Absolute percentage error', `${trial.absolutePercentageError.toFixed(2)}%`],
        ]} />
        <TrialResult title="Food level" fields={foodLevel && [
          ['Actual', foodLevel.actual],
          ['Detected', foodLevel.detected],
          ['Notification', foodLevel.notified ? 'Yes' : 'No'],
          ['Response time', `${foodLevel.seconds} s`],
          ['Result', foodLevel.actual === foodLevel.detected ? 'Correct' : 'Incorrect'],
        ]} />
        <TrialResult title="IR blockage test" fields={blockage && [
          ['Dispensing command', blockage.command],
          ['Actual condition', blockage.actual],
          ['IR sensor', blockage.detected],
          ['Notification', blockage.notified ? 'Yes' : 'No'],
          ['Response time', `${blockage.seconds} s`],
        ]} />
        <TrialResult title="Feeding schedule" fields={schedule && [
          ['Scheduled time', schedule.scheduled],
          ['Actual feeding time', schedule.fed ?? 'No feeding'],
          ['Successful execution', schedule.successful ? 'Yes' : 'No'],
          ['Time difference', schedule.delayMinutes === null ? '—' : `${schedule.delayMinutes} min`],
          ['Result', !schedule.successful ? 'Missed feeding' : schedule.delayMinutes === 0 ? 'On schedule' : 'Slight delay'],
        ]} />
      </div>
    </>
  );
}
