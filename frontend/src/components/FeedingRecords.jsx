import { useEffect, useRef, useState } from 'react';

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

export default function FeedingRecords({ records, onClose }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dialog = useRef(null);
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);
  const trial = records[selectedIndex];
  const { foodLevel, blockage, schedule } = trial;

  return (
    <dialog ref={dialog} className="feeding-record-dialog" aria-labelledby="feeding-record-title" onClose={onClose}>
      <header>
        <h2 id="feeding-record-title">Feeding records</h2>
        <button className="btn-secondary" onClick={() => dialog.current.close()}>Close</button>
      </header>
      <label className="trial-picker">
        Record
        <select value={selectedIndex} onChange={event => setSelectedIndex(Number(event.target.value))}>
          {records.map((row, index) => (
            <option key={row.date + '-' + row.number} value={index}>{row.date} · Trial {row.number}</option>
          ))}
        </select>
      </label>
      <p className="record-source">{trial.source === 'simulated' ? 'Simulated data' : 'Supplied trial table · assigned date'}</p>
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
    </dialog>
  );
}
