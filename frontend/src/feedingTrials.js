// Target and measured weights from the supplied dispensing trial table, in trial order.
const measurements = [
  { target: 20, actual: [18.60, 19.50, 19.50, 20.00, 20.00] },
  { target: 40, actual: [41.80, 38.96, 39.90, 39.50, 40.30] },
  { target: 60, actual: [61.80, 60.09, 59.98, 59.00, 61.00] },
  { target: 80, actual: [77.20, 80.20, 79.83, 81.00, 80.20] },
  { target: 100, actual: [101.30, 99.13, 100.40, 98.80, 99.14] },
];

// Table 4.2 uses the same trial numbers. Only trials 1–8 have food-level results.
const foodLevelByTrial = {
  1: { actual: 'Full', detected: 'Full', notified: true, seconds: 3 },
  2: { actual: 'Full', detected: 'Full', notified: true, seconds: 2 },
  3: { actual: 'Sufficient', detected: 'Full', notified: true, seconds: 6 },
  4: { actual: 'Sufficient', detected: 'Sufficient', notified: true, seconds: 4 },
  5: { actual: 'Low', detected: 'Low', notified: true, seconds: 3 },
  6: { actual: 'Low', detected: 'Low', notified: true, seconds: 2 },
  7: { actual: 'Empty', detected: 'Empty', notified: true, seconds: 4 },
  8: { actual: 'Empty', detected: 'Low', notified: true, seconds: 4 },
};

// All ten IR tests record an executed command and a notification.
const blockageByTrial = {
  1: { actual: 'No obstruction', detected: 'No blockage detected', seconds: 2 },
  2: { actual: 'No obstruction', detected: 'No blockage detected', seconds: 3 },
  3: { actual: 'Obstructed', detected: 'Blockage detected', seconds: 2 },
  4: { actual: 'Obstructed', detected: 'Blockage detected', seconds: 2 },
  5: { actual: 'No obstruction', detected: 'No blockage detected', seconds: 1 },
  6: { actual: 'No obstruction', detected: 'No blockage detected', seconds: 3 },
  7: { actual: 'Obstructed', detected: 'Blockage detected', seconds: 4 },
  8: { actual: 'Obstructed', detected: 'Blockage detected', seconds: 2 },
  9: { actual: 'No obstruction', detected: 'No blockage detected', seconds: 2 },
  10: { actual: 'No obstruction', detected: 'No blockage detected', seconds: 1 },
};

// Table 4.4 records successful execution for each of these twelve schedules.
const scheduleByTrial = {
  1: { scheduled: '6:00 AM', fed: '6:03 AM', delayMinutes: 3 },
  2: { scheduled: '12:00 PM', fed: '12:01 PM', delayMinutes: 1 },
  3: { scheduled: '6:00 PM', fed: '6:01 PM', delayMinutes: 1 },
  4: { scheduled: '6:00 AM', fed: '6:00 AM', delayMinutes: 0 },
  5: { scheduled: '12:00 PM', fed: '12:01 PM', delayMinutes: 1 },
  6: { scheduled: '6:00 PM', fed: '6:00 PM', delayMinutes: 0 },
  7: { scheduled: '6:00 AM', fed: '6:01 AM', delayMinutes: 1 },
  8: { scheduled: '12:00 PM', fed: '12:00 PM', delayMinutes: 0 },
  9: { scheduled: '6:00 PM', fed: '6:02 PM', delayMinutes: 2 },
  10: { scheduled: '6:00 AM', fed: '6:00 AM', delayMinutes: 0 },
  11: { scheduled: '12:00 PM', fed: '12:01 PM', delayMinutes: 1 },
  12: { scheduled: '6:00 PM', fed: '6:01 PM', delayMinutes: 1 },
};

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function weightResult(target, actual) {
  const error = (Math.round(actual * 100) - target * 100) / 100;
  return { target, actual, error, absolutePercentageError: Math.abs(error) * 100 / target };
}

// Four trials per calendar day from November 2, in the supplied trial order.
export const feedingTrials = measurements.flatMap(({ target, actual }) =>
  actual.map(weight => ({ target, actual: weight }))
).map(({ target, actual }, index) => {
  const number = index + 1;
  const blockage = blockageByTrial[number];
  const schedule = scheduleByTrial[number];
  return {
    number,
    date: dateFormat.format(Date.UTC(2026, 10, 2 + Math.floor(index / 4))),
    ...weightResult(target, actual),
    foodLevel: foodLevelByTrial[number] ?? null,
    blockage: blockage ? { ...blockage, command: 'Executed', notified: true } : null,
    schedule: schedule ? { ...schedule, successful: true } : null,
  };
});

function simulateOctober() {
  // A fixed seed gives every dashboard the same example readings on every visit.
  let seed = 20261001;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function pick(values) {
    return values[Math.floor(random() * values.length)];
  }
  const slots = ['6:00 AM', '10:00 AM', '2:00 PM', '6:00 PM'];
  const alternateLevel = { Full: 'Sufficient', Sufficient: 'Full', Low: 'Empty', Empty: 'Low' };
  return Array.from({ length: 31 * slots.length }, (_, index) => {
    const target = pick([20, 40, 60, 80, 100]);
    const level = pick(['Full', 'Sufficient', 'Sufficient', 'Low', 'Low', 'Empty']);
    const detectedLevel = random() < 0.9 ? level : alternateLevel[level];
    const blocked = random() < 0.06;
    const successful = level !== 'Empty' && !blocked;
    const actual = successful ? Math.round(target * (0.97 + random() * 0.06) * 100) / 100 : 0;
    const scheduled = slots[index % slots.length];
    const delayMinutes = successful ? pick([0, 0, 0, 1, 1, 2, 3]) : null;
    return {
      number: index + 1,
      date: dateFormat.format(Date.UTC(2026, 9, 1 + Math.floor(index / slots.length))),
      ...weightResult(target, actual),
      foodLevel: { actual: level, detected: detectedLevel, notified: true, seconds: pick([2, 3, 4, 5, 6]) },
      blockage: {
        actual: blocked ? 'Obstructed' : 'No obstruction',
        detected: blocked ? 'Blockage detected' : 'No blockage detected',
        command: 'Executed', notified: true, seconds: pick([1, 2, 3, 4]),
      },
      schedule: {
        scheduled, successful, delayMinutes,
        fed: successful ? scheduled.replace(':00', ':' + String(delayMinutes).padStart(2, '0')) : null,
      },
    };
  });
}

export const octoberTrials = simulateOctober();

export function trialTooltip(trials, simulated) {
  return {
    title: ([item]) => {
      const trial = trials[item.dataIndex];
      return `${simulated ? 'Simulated trial' : 'Trial'} ${trial.number} · ${trial.date}, 2026`;
    },
    label: item => `${item.dataset.label}: ${item.parsed.y.toFixed(2)} g`,
    afterBody: ([item]) => {
      const { error, absolutePercentageError, foodLevel } = trials[item.dataIndex];
      return [
        `Signed error: ${error >= 0 ? '+' : ''}${error.toFixed(2)} g`,
        `Absolute percentage error: ${absolutePercentageError.toFixed(2)}%`,
        ...(foodLevel ? [
          `Actual food level: ${foodLevel.actual}`,
          `Detected food level: ${foodLevel.detected}`,
          `Notification: ${foodLevel.notified ? 'Yes' : 'No'} · Response: ${foodLevel.seconds} s`,
        ] : ['Food level: No recorded result']),
      ];
    },
  };
}
