/**
 * New-design (UI Redesign) user stories covered by the revamp suite.
 * Source: Jira project B2C, epics "UI Redesign - …" (zeidex-new.atlassian.net).
 * `jiraStatus` is the status when the tests were written; update it when you refresh the suite.
 * Only stories that finished development (Ready for Testing / Testing / Story UAT / Bug fixing / Done) are automated.
 * Web stories only ("Web" / "Website" in the title): mobile-app stories and tasks are out of scope.
 * Figma reference: the web desktop frames and the responsive (mobile-width web) frames, never the native app frames.
 */
export type Story = { key: string; epic: string; title: string; jiraStatus: string };

export const STORIES: Story[] = [
  { key: 'B2C-13417', epic: 'Home Screen', title: 'Web - [New Design] Home Screen', jiraStatus: 'Done' },
  { key: 'B2C-13419', epic: 'Home Screen', title: 'Website - [New Design] Header', jiraStatus: 'Done' },
  { key: 'B2C-13420', epic: 'Home Screen', title: 'Website - [New Design] Footer', jiraStatus: 'Done' },
  { key: 'B2C-13421', epic: 'Home Screen', title: 'Website - [New Design] Home - Find Hotels by Destination', jiraStatus: 'Done' },
  { key: 'B2C-13424', epic: 'Home Screen', title: 'Website - [New Design] Home - Why Book With MacQueen & App Banner', jiraStatus: 'Done' },
  { key: 'B2C-13778', epic: 'Offers & Loyalty', title: 'Website - [New Design] Home Page - Our latest offers', jiraStatus: 'Ready for Testing' },
  { key: 'B2C-13727', epic: 'Saved Hotels', title: 'Website - [New Design] - "Popular in Saudi Arabia"', jiraStatus: 'Done' },
  { key: 'B2C-13383', epic: 'Search Results', title: 'Web - [New Design] Search Results - Listing', jiraStatus: 'Testing' },
  { key: 'B2C-13430', epic: 'Search Results', title: 'Website - [New Design] Search Results - Filters & Sort', jiraStatus: 'Story UAT' },
  { key: 'B2C-13431', epic: 'Search Results', title: 'Website - [New Design] Search Results - Map View', jiraStatus: 'Testing' },
  { key: 'B2C-13533', epic: 'Search Results', title: 'Website - [New Design] Search Results - Sold-out Hotel Card', jiraStatus: 'Done' },
  { key: 'B2C-13534', epic: 'Search Results', title: 'Website - [New Design] Search Results - Hotel Rating, Price and Page States', jiraStatus: 'Done' },
  { key: 'B2C-13679', epic: 'Search Results', title: 'Website - [New Design] Search Results - Search Section', jiraStatus: 'Done' },
  { key: 'B2C-13744', epic: 'Search Results', title: 'Website - [New Design] Search - Validation States', jiraStatus: 'Bug fixing' },
  // Hotel Details epic (B2C-13377). B2C-13682 "Hotel Details Updates" has no AC (backend changes, Done when the web stories pass).
  { key: 'B2C-13396', epic: 'Hotel Details', title: 'Web - [New Design] Hotel Details - Header, Navigation, Location & Property Info', jiraStatus: 'Done' },
  { key: 'B2C-13545', epic: 'Hotel Details', title: 'Web - [New Design] Hotel Details - Room Cards, Rates & Modals', jiraStatus: 'Ready for Testing' },
  { key: 'B2C-13546', epic: 'Hotel Details', title: 'Web - [New Design] Hotel Details - Overview & Guest Reviews', jiraStatus: 'Done' },
  { key: 'B2C-13548', epic: 'Hotel Details', title: 'Web - [New Design] Hotel Details - You Might Also Like', jiraStatus: 'Testing' },
  { key: 'B2C-13585', epic: 'Hotel Details', title: 'Web - [New Design] Hotel Details - Photo Gallery', jiraStatus: 'Done' },
  { key: 'B2C-13586', epic: 'Hotel Details', title: 'Web - [New Design] Hotel Details - Rooms Dates & Guests Editing', jiraStatus: 'Done' },
  { key: 'B2C-13760', epic: 'Hotel Details', title: 'Web - [New Design] Hotel Details - Gallery', jiraStatus: 'Testing' },
];

export const JIRA_BROWSE = 'https://zeidex-new.atlassian.net/browse/';
export type StoryKey = (typeof STORIES)[number]['key'];

/** Test title: "B2C-13417 | Hero banner | the Next arrow moves to the next hotel @revamp". */
export function story(key: StoryKey, area: string, check: string, ...tags: string[]) {
  if (!STORIES.some(s => s.key === key)) throw new Error(`Unknown story ${key}: add it to tests/revamp/stories.ts`);
  return [`${key} | ${area} | ${check}`, '@revamp', ...tags].join(' ');
}
