const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';
const APP_TZ_OFFSET = process.env.APP_TZ_OFFSET || '+05:30';

const LOCAL_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/;

function formatLocalDateTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return '';
  }

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
      .formatToParts(d)
      .map(({ type, value }) => [type, value]),
  );

  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

function formatLocalDateOnly(date = new Date()) {
  return formatLocalDateTime(date).slice(0, 10);
}

function parseLocalDateTime(value) {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const trimmed = String(value).trim();
  const wall = trimmed.match(LOCAL_DATETIME_RE);
  if (wall) {
    return new Date(
      `${wall[1]}-${wall[2]}-${wall[3]}T${wall[4]}:${wall[5]}:${wall[6]}${APP_TZ_OFFSET}`,
    );
  }

  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function parseLocalDayStart(ymd) {
  const match = String(ymd).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }
  return new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00${APP_TZ_OFFSET}`);
}

function parseLocalDayEnd(ymd) {
  const match = String(ymd).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }
  return new Date(`${match[1]}-${match[2]}-${match[3]}T23:59:59.999${APP_TZ_OFFSET}`);
}

function coerceToDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  return parseLocalDateTime(value) ?? (Number.isNaN(new Date(value).getTime()) ? null : new Date(value));
}

function formatLocalReportDate(value) {
  const date = coerceToDate(value);
  if (!date) {
    return '';
  }

  return date.toLocaleDateString('en-GB', {
    timeZone: APP_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatLocalReportTime(value) {
  const date = coerceToDate(value);
  if (!date) {
    return '';
  }

  return date.toLocaleTimeString('en-US', {
    timeZone: APP_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatLocalBucketLabel(ts) {
  return formatLocalReportTime(new Date(ts));
}

module.exports = {
  APP_TIMEZONE,
  APP_TZ_OFFSET,
  formatLocalDateTime,
  formatLocalDateOnly,
  parseLocalDateTime,
  parseLocalDayStart,
  parseLocalDayEnd,
  coerceToDate,
  formatLocalReportDate,
  formatLocalReportTime,
  formatLocalBucketLabel,
};
