export const sampleWedding = {
  couple: 'Rahul & Priya',
  date: '14 Dec',
  daysToGo: 45,
  tasksDone: 28,
  tasksTotal: 40,
  spent: 450000,
  budget: 750000,
  confirmed: 240,
  invited: 350,
  tasks: [
    { name: 'Haldi décor', status: 'complete' },
    { name: 'Mehendi artist', status: 'inProgress' },
    { name: 'Baraat & reception', status: 'pending' },
  ],
} as const

export const sampleStories = [
  { name: 'Ananya & Kabir', location: 'Udaipur', quote: 'quote1' },
  { name: 'Sunita', location: 'Jaipur', quote: 'quote2' },
  { name: 'Vikram', location: 'Bengaluru', quote: 'quote3' },
] as const
