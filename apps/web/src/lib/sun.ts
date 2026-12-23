/** How many degrees the sun stands above the ground. Good to about a degree, which is plenty for paper. */
export function sunHeight(at: number, lat = 37.54, east = -77.44) {
  const rad = Math.PI / 180,
    d = at / 864e5 - 10957.5, // days since the year 2000
    g = (357.529 + 0.98560028 * d) * rad,
    q = 280.459 + 0.98564736 * d,
    l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad,
    tilt = 23.439 * rad,
    up = Math.asin(Math.sin(tilt) * Math.sin(l)),
    along = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)),
    turn = ((18.697374558 + 24.06570982441908 * d) * 15 + east) * rad - along;
  return Math.asin(Math.sin(lat * rad) * Math.sin(up) + Math.cos(lat * rad) * Math.cos(up) * Math.cos(turn)) / rad;
}
