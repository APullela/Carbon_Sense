/** "1 check", "2 checks". */
export const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
/** What comes after "3 of 20". Nobody can have a repeat with only one check. */
export const wereRepeats = (m: number) => (m === 1 ? 'checks was a repeat' : 'checks were repeats');
/** "a 3-hour job", "an 8-hour job", "a half-hour job". */
export const jobOf = (hours: number) =>
  hours === 0.5 ? 'a half-hour job' : `${/^(8|11)/.test(String(hours)) ? 'an' : 'a'} ${hours}-hour job`;
/** "May 1", and the year too if it isn't this one. */
export const dayIn = (at: string, now = new Date()) => {
  const d = new Date(at);
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
};
