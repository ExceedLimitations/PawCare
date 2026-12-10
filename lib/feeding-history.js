'use strict';

function shiftDay(day, days) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function historyRange(period, selected, today, range) {
  if (selected !== undefined && (typeof selected !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(selected) || selected < '0001-01-01' || selected > today ||
      !Number.isFinite(Date.parse(selected)) ||
      shiftDay(selected, 0) !== selected)) return null;
  const end = selected ?? today;
  if (period === 'weekly' && selected && range === 'calendar') {
    const weekday = new Date(selected + 'T00:00:00Z').getUTCDay();
    const monday = shiftDay(selected, -((weekday + 6) % 7));
    return { start: monday, end: shiftDay(monday, 6) };
  }
  if (period === 'monthly' && selected) {
    const start = selected.slice(0, 7) + '-01';
    const nextMonth = new Date(start + 'T00:00:00Z');
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
    return { start, end: shiftDay(nextMonth.toISOString().slice(0, 10), -1) };
  }
  const daysBack = { daily: 0, weekly: 6, monthly: 29 }[period];
  return daysBack === undefined ? null : { start: shiftDay(end, -daysBack), end };
}

function trialHour(trial) {
  const clock = trial.schedule?.fed ?? trial.schedule?.scheduled;
  if (!clock) return 'unknown';
  const [time, meridiem] = clock.split(' ');
  return String(Number(time.split(':')[0]) % 12 + (meridiem === 'PM' ? 12 : 0)).padStart(2, '0');
}

async function readRange(db, period, { start, end }, localTime) {
  // Read a UTC margin and then filter by local calendar day, including across DST.
  const [feeds, trials] = await Promise.all([
    db.collection('feedings')
      .where('timestamp', '>=', shiftDay(start, -1) + 'T00:00:00.000Z')
      .where('timestamp', '<', shiftDay(end, 2) + 'T00:00:00.000Z').get(),
    db.collection('feeding_trials').where('date', '>=', start).where('date', '<=', end).get(),
  ]);

  const daily = period === 'daily';
  const buckets = new Map();
  function bucket(key) {
    if (!buckets.has(key)) buckets.set(key, { [daily ? 'hour' : 'day']: key, count: 0, total_g: 0 });
    return buckets.get(key);
  }
  if (!daily) {
    for (let day = start; day <= end; day = shiftDay(day, 1)) bucket(day);
  }
  feeds.forEach(doc => {
    const feed = doc.data();
    const stamp = localTime.format(new Date(feed.timestamp));
    const day = stamp.slice(0, 10);
    if (day < start || day > end) return;
    const row = bucket(daily ? stamp.slice(11, 13) : day);
    row.count++;
    row.total_g += Number(feed.portion_g) || 0;
  });
  trials.forEach(doc => {
    const trial = doc.data();
    const row = bucket(daily ? trialHour(trial) : trial.date);
    row.count++;
    row.total_g += trial.actual;
    (row.trials ??= []).push(trial);
  });
  return Array.from(buckets.keys()).sort().map(key => {
    const row = buckets.get(key);
    row.total_g = Math.round(row.total_g * 100) / 100;
    row.trials?.sort((a, b) => a.number - b.number);
    return row;
  });
}

async function readFeedingHistory(db, period, selected, timezone, fallbackToLatest = false, rangeMode) {
  const localTime = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23', minute: '2-digit',
  });
  const now = new Date();
  const today = localTime.format(now).slice(0, 10);
  const range = historyRange(period, selected, today, rangeMode);
  if (!range) return null;
  const rows = await readRange(db, period, range, localTime);
  if (!fallbackToLatest || selected !== undefined || period === 'daily' || rows.some(row => row.count > 0)) return rows;

  // Only empty rolling charts look back. Select the latest date across both sources.
  const [feed, trial] = await Promise.all([
    db.collection('feedings').where('timestamp', '<=', now.toISOString()).orderBy('timestamp', 'desc').limit(1).get(),
    db.collection('feeding_trials').where('date', '<=', today).orderBy('date', 'desc').limit(1).get(),
  ]);
  const latestFeedDay = feed.empty ? '' : localTime.format(new Date(feed.docs[0].get('timestamp'))).slice(0, 10);
  const latestTrialDay = trial.empty ? '' : trial.docs[0].get('date');
  const latestDay = latestFeedDay > latestTrialDay ? latestFeedDay : latestTrialDay;
  if (!latestDay) return rows;
  const end = latestDay < range.start ? latestDay : today;
  return readRange(db, period, historyRange(period, undefined, end), localTime);
}

module.exports = { readFeedingHistory };
