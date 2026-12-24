/** What somebody adds to their own check. Kept here once, so the ride, the page and the test show the same thing. */
export const GATE = `- uses: actions/checkout@v6
- uses: APullela/Carbon_Sense/gate@main
  id: gate
- if: steps.gate.outputs.needed == 'true'
  run: npm test`;
/** A made-up project's check, for people who have none at hand. The page says Sample next to it. */
export const LEMONADE = `name: Lemonade stand
on: [push, pull_request]
jobs:
  recipes:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
      - run: npm ci
      - run: npm test
  build and send:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: npm ci && npm run build
      - name: Tell the team
        run: 'curl -X POST https://chat.example.com/hook -d "built"'
  taste:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: ./scripts/taste.sh
`;
