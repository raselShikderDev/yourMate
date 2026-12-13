/**
 * Pure helper to format time remaining until an offer ends.
 * Returns e.g. "2d 4h", "3h 20m", "12m", or "Ended" if past.
 */
export function timeLeftLabel(endsAt: string, now: number = Date.now()): string {
  const endTime = new Date(endsAt).getTime();
  const timeLeft = endTime - now;

  if (timeLeft <= 0) {
    return "Ended";
  }

  const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
  const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) {
    return `${days}d ${hours}h`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
}
